import { db, usageLogs, users } from "@fidel-tools/db";
import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { validateApiKey } from "@/lib/api-keys";
import { apiRateLimit, apiRateLimitPro } from "@/lib/rate-limit";

function countTokensFromBody(body: unknown): number {
  if (!body || typeof body !== "object") return 0;
  const record = body as Record<string, unknown>;
  if (typeof record.text === "string") {
    return record.text.split(/\s+/).filter(Boolean).length;
  }
  if (typeof record.word === "string") {
    return record.word.trim() ? 1 : 0;
  }
  if (Array.isArray(record.words)) {
    return record.words.length;
  }
  return 0;
}

export async function withApiAuth(
  req: NextRequest,
  handler: (userId: string, keyId: string) => Promise<NextResponse>,
): Promise<NextResponse> {
  const start = Date.now();
  const raw =
    req.headers.get("x-api-key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");

  if (!raw) {
    return NextResponse.json(
      { error: "Missing API key. Provide X-API-Key header." },
      { status: 401 },
    );
  }

  let userId: string;
  let keyId: string;
  let limit: number;
  let remaining: number;

  try {
    const authResult = await validateApiKey(raw);
    if (!(authResult.valid && authResult.userId && authResult.keyId)) {
      return NextResponse.json({ error: "Invalid or revoked API key." }, { status: 401 });
    }
    userId = authResult.userId;
    keyId = authResult.keyId;

    const [user] = await db.select({ tier: users.tier }).from(users).where(eq(users.id, userId));
    const limiter = user?.tier === "pro" ? apiRateLimitPro : apiRateLimit;

    const rl = await limiter.limit(userId);
    limit = rl.limit;
    remaining = rl.remaining;
    if (!rl.success) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Please slow down." },
        {
          status: 429,
          headers: {
            "X-RateLimit-Limit": String(rl.limit),
            "X-RateLimit-Remaining": String(rl.remaining),
            "X-RateLimit-Reset": String(rl.reset),
            "Retry-After": String(Math.ceil((rl.reset - Date.now()) / 1000)),
          },
        },
      );
    }
  } catch (err) {
    console.error("API auth/rate-limit check failed:", err);
    return NextResponse.json(
      { error: "Authentication service temporarily unavailable." },
      { status: 503 },
    );
  }

  let tokensProcessed = 0;
  if (req.method === "POST" || req.method === "PUT" || req.method === "PATCH") {
    try {
      const cloned = req.clone();
      const body = await cloned.json().catch(() => null);
      tokensProcessed = countTokensFromBody(body);
    } catch {
      // ignore non-JSON bodies
    }
  }

  let response: NextResponse;
  try {
    response = await handler(userId, keyId);
  } catch (err) {
    console.error(err);
    response = NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  // Log usage (fire-and-forget)
  db.insert(usageLogs)
    .values({
      apiKeyId: keyId,
      userId,
      endpoint: req.nextUrl.pathname,
      method: req.method,
      statusCode: response.status,
      latencyMs: Date.now() - start,
      tokensProcessed,
    })
    .catch(console.error);

  response.headers.set("X-RateLimit-Limit", String(limit));
  response.headers.set("X-RateLimit-Remaining", String(remaining));

  return response;
}
