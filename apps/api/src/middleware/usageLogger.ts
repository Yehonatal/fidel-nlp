import type { MiddlewareHandler } from "hono";
import { pool } from "../db.js";

function countTokensFromBody(body: unknown): number {
  if (!body || typeof body !== "object") return 0;
  const record = body as Record<string, unknown>;

  if (typeof record.text === "string") {
    return record.text.split(/\s+/).filter(Boolean).length;
  }
  if (typeof record.query === "string") {
    return record.query.split(/\s+/).filter(Boolean).length;
  }
  if (typeof record.word === "string") {
    return record.word.trim() ? 1 : 0;
  }
  if (Array.isArray(record.words)) {
    return record.words.length;
  }
  if (Array.isArray(record.docs)) {
    return record.docs.reduce<number>((acc, doc) => {
      if (
        doc &&
        typeof doc === "object" &&
        typeof (doc as { content?: unknown }).content === "string"
      ) {
        return acc + (doc as { content: string }).content.split(/\s+/).filter(Boolean).length;
      }
      return acc;
    }, 0);
  }
  return 0;
}

export const logUsage: MiddlewareHandler = async (c, next) => {
  const start = Date.now();

  // Clone and parse request body BEFORE next() consumes the stream
  let tokensProcessed = 0;
  if (c.req.method === "POST" || c.req.method === "PUT" || c.req.method === "PATCH") {
    try {
      const clonedReq = c.req.raw.clone();
      const body = await clonedReq.json().catch(() => null);
      tokensProcessed = countTokensFromBody(body);
    } catch {
      // Ignore non-JSON or unreadable request bodies
    }
  }

  await next();

  const userId = c.get("apiKeyOwner");
  const apiKeyId = c.get("apiKeyId");

  if (!userId) {
    return;
  }

  const endpoint = c.req.path;
  const method = c.req.method;
  const statusCode = c.res.status;
  const latencyMs = Date.now() - start;

  pool
    .query(
      `INSERT INTO usage_logs (api_key_id, user_id, endpoint, method, status_code, latency_ms, tokens_processed)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        apiKeyId && apiKeyId !== "internal-developer-passkey" ? apiKeyId : null,
        userId,
        endpoint,
        method,
        statusCode,
        latencyMs,
        tokensProcessed,
      ],
    )
    .catch((err) => {
      console.error(`[Usage Logger Error] Failed to write usage log for user "${userId}":`, err);
    });
};
