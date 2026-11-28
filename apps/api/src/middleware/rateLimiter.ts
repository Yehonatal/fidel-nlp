import type { MiddlewareHandler } from "hono";

const MAX_STORE_ENTRIES = 10_000;
const stores: Record<number, Map<string, { count: number; resetTime: number }>> = {};

function pruneExpired(store: Map<string, { count: number; resetTime: number }>, now: number) {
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

export function rateLimiter(options: {
  windowMs: number;
  max: number;
  keyGenerator: (c: any) => string;
}): MiddlewareHandler {
  const { windowMs, max, keyGenerator } = options;

  if (!stores[windowMs]) {
    stores[windowMs] = new Map();
  }
  const store = stores[windowMs];

  return async (c, next) => {
    const key = keyGenerator(c);
    const now = Date.now();

    const existing = store.get(key);
    if (!existing || now > existing.resetTime) {
      if (store.size >= MAX_STORE_ENTRIES) {
        pruneExpired(store, now);
      }
      store.set(key, {
        count: 1,
        resetTime: now + windowMs,
      });
    } else {
      existing.count++;
    }

    const entry = store.get(key)!;
    const current = entry.count;
    const reset = entry.resetTime;

    // Set standard rate limit headers on response
    c.header("X-RateLimit-Limit", max.toString());
    c.header("X-RateLimit-Remaining", Math.max(0, max - current).toString());
    c.header("X-RateLimit-Reset", Math.ceil(reset / 1000).toString());

    if (current > max) {
      return c.json(
        {
          error: "Too Many Requests",
          message: `You have exceeded the rate limit of ${max} requests per ${windowMs / (60 * 60 * 1000)} hour(s).`,
        },
        429,
      );
    }

    await next();
  };
}

function getClientIp(c: any): string {
  const forwarded = c.req.header("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return "ip-unknown";
}

// Demo Limit: 2 requests per endpoint per hour per IP
const demoLimiter = rateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 2,
  keyGenerator: (c) => {
    const ip = getClientIp(c);
    const path = c.req.path;
    return `demo:${ip}:${path}`;
  },
});

// Standard Limit: 60 requests per 15 minutes per API Key (safeguard Render free tier)
const standardLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyGenerator: (c) => {
    const apiKeyId = c.get("apiKeyId") || c.get("apiKeyHash") || c.get("apiKeyOwner") || "no-key";
    const path = c.req.path;
    return `standard:${apiKeyId}:${path}`;
  },
});

// Global IP Limiter: 150 requests per 15 minutes per IP
export const globalIpLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 150,
  keyGenerator: (c) => {
    const ip = getClientIp(c);
    return `global:${ip}`;
  },
});

export const apiRateLimiter: MiddlewareHandler = async (c, next) => {
  if (c.get("isDemoKey")) {
    return demoLimiter(c, next);
  }
  return standardLimiter(c, next);
};
