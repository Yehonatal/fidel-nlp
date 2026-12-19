import type { Context, MiddlewareHandler } from "hono";

const MAX_STORE_ENTRIES = 10_000;

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

function pruneExpired(store: Map<string, RateLimitEntry>, now: number) {
  for (const [k, v] of store.entries()) {
    if (now > v.resetTime) {
      store.delete(k);
    }
  }
  while (store.size >= MAX_STORE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

export function formatWindowDuration(windowMs: number): string {
  const hourMs = 60 * 60 * 1000;
  const minuteMs = 60 * 1000;
  if (windowMs >= hourMs && windowMs % hourMs === 0) {
    const hours = windowMs / hourMs;
    return `${hours} hour(s)`;
  }
  if (windowMs >= minuteMs && windowMs % minuteMs === 0) {
    const minutes = windowMs / minuteMs;
    return `${minutes} minute(s)`;
  }
  return `${Math.ceil(windowMs / 1000)} second(s)`;
}

export function getClientIp(c: Context): string {
  const cfIp = c.req.header("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const realIp = c.req.header("x-real-ip")?.trim();
  if (realIp) return realIp;

  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
    if (hops.length > 0) {
      // Rightmost hop is appended by the trusted edge proxy (e.g. Render/Vercel/Nginx)
      return hops[hops.length - 1] ?? "ip-unknown";
    }
  }

  return "ip-unknown";
}

export function rateLimiter(options: {
  windowMs: number;
  max: number;
  keyGenerator: (c: Context) => string;
}): MiddlewareHandler {
  const { windowMs, max, keyGenerator } = options;
  // Each limiter gets its own isolated store so traffic in one bucket cannot evict another
  const store = new Map<string, RateLimitEntry>();

  return async (c, next) => {
    const key = keyGenerator(c);
    const now = Date.now();

    let entry = store.get(key);
    if (!entry || now > entry.resetTime) {
      if (store.size >= MAX_STORE_ENTRIES) {
        pruneExpired(store, now);
      }
      entry = {
        count: 1,
        resetTime: now + windowMs,
      };
      store.set(key, entry);
    } else {
      entry.count++;
    }

    const current = entry.count;
    const reset = entry.resetTime;

    c.header("X-RateLimit-Limit", max.toString());
    c.header("X-RateLimit-Remaining", Math.max(0, max - current).toString());
    c.header("X-RateLimit-Reset", Math.ceil(reset / 1000).toString());

    if (current > max) {
      return c.json(
        {
          error: "Too Many Requests",
          message: `You have exceeded the rate limit of ${max} requests per ${formatWindowDuration(windowMs)}.`,
        },
        429,
      );
    }

    await next();
  };
}

// Demo Limit: 2 requests per endpoint per hour per IP
const demoLimiter = rateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 2,
  keyGenerator: (c) => `demo:${getClientIp(c)}:${c.req.path}`,
});

// Standard Limit: 60 requests per 15 minutes per API Key across NLP endpoints
const standardLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyGenerator: (c) => {
    const apiKeyId = c.get("apiKeyId") || c.get("apiKeyHash") || c.get("apiKeyOwner") || "no-key";
    return `standard:${apiKeyId}`;
  },
});

// Global IP Limiter: 150 requests per 15 minutes per IP
export const globalIpLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 150,
  keyGenerator: (c) => `global:${getClientIp(c)}`,
});

// Strict Auth Limiter: 20 requests per 15 minutes per IP
export const authRateLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (c) => `auth:${getClientIp(c)}`,
});

export const apiRateLimiter: MiddlewareHandler = async (c, next) => {
  if (c.get("isDemoKey")) {
    return demoLimiter(c, next);
  }
  return standardLimiter(c, next);
};
