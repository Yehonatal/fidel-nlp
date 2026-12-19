import crypto from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { verify } from "hono/jwt";
import { pool } from "../db.js";

let devEphemeralJwtSecret: string | null = null;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getJwtSecret(): string {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable must be set in production.");
  }
  if (!devEphemeralJwtSecret) {
    devEphemeralJwtSecret = crypto.randomBytes(32).toString("hex");
    console.warn("WARNING: JWT_SECRET is not set; using an ephemeral development secret.");
  }
  return devEphemeralJwtSecret;
}

export function timingSafeHashEquals(a: string, b: string): boolean {
  const digestA = crypto.createHash("sha256").update(a).digest();
  const digestB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function getDemoKey(): string {
  return (
    process.env.DEMO_API_KEY || (process.env.NODE_ENV !== "production" ? "fidel_dev_key_2026" : "")
  );
}

export function isDemoKeyValue(rawKey: string): boolean {
  const demoKey = getDemoKey();
  return Boolean(demoKey && timingSafeHashEquals(rawKey, demoKey));
}

export function isDemoKeyHash(hash: string): boolean {
  const demoKey = getDemoKey();
  if (!demoKey) return false;
  const demoHash = sha256Hex(demoKey);
  return timingSafeHashEquals(hash, demoHash);
}

async function lookupApiKeyByHash(hash: string) {
  const result = await pool.query(
    `SELECT id, user_id, name
     FROM api_keys
     WHERE key_hash = $1
       AND status = 'active'
       AND (expires_at IS NULL OR expires_at > NOW())`,
    [hash],
  );
  if (result.rowCount && result.rowCount > 0) {
    const row = result.rows[0];
    pool
      .query("UPDATE api_keys SET last_used_at = NOW() WHERE id = $1", [row.id])
      .catch((err) => console.error("Failed to update api_keys.last_used_at:", err));
    return row;
  }
  return null;
}

async function isApiKeyIdActive(apiKeyId: string): Promise<boolean> {
  if (!UUID_REGEX.test(apiKeyId)) {
    return true;
  }
  const result = await pool.query(
    `SELECT 1 FROM api_keys
     WHERE id = $1
       AND status = 'active'
       AND (expires_at IS NULL OR expires_at > NOW())`,
    [apiKeyId],
  );
  return Boolean(result.rowCount && result.rowCount > 0);
}

async function isMonthlyQuotaExceeded(userId: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT u.monthly_quota, COUNT(l.id)::int AS used
     FROM users u
     LEFT JOIN usage_logs l
       ON l.user_id = u.id
      AND l.created_at >= date_trunc('month', NOW())
     WHERE u.id = $1
     GROUP BY u.id, u.monthly_quota`,
    [userId],
  );
  if (!result.rowCount || result.rowCount === 0) return false;
  const { monthly_quota, used } = result.rows[0] as { monthly_quota: number; used: number };
  return typeof monthly_quota === "number" && monthly_quota > 0 && used >= monthly_quota;
}

export async function validateInternalCredentials(
  passkey: string,
  passphrase: string,
): Promise<{ valid: boolean; userId?: string; apiKeyId?: string | null; hash?: string }> {
  const passkeyHash = sha256Hex(passkey);
  const passphraseHash = sha256Hex(passphrase);

  // Match an API key row first (requires a valid passphrase in internal_auth)
  const passphraseMatch = await pool.query(
    "SELECT 1 FROM internal_auth WHERE passphrase_hash = $1 LIMIT 1",
    [passphraseHash],
  );
  const keyRow = await lookupApiKeyByHash(passkeyHash);
  if (keyRow && passphraseMatch.rowCount && passphraseMatch.rowCount > 0) {
    return { valid: true, userId: keyRow.user_id, apiKeyId: keyRow.id, hash: passkeyHash };
  }

  // Fallback: match passkey AND passphrase on the SAME internal_auth row
  const pairMatch = await pool.query(
    "SELECT id FROM internal_auth WHERE passkey_hash = $1 AND passphrase_hash = $2 LIMIT 1",
    [passkeyHash, passphraseHash],
  );
  if (pairMatch.rowCount && pairMatch.rowCount > 0) {
    return {
      valid: true,
      userId: "default-developer",
      apiKeyId: "internal-developer-passkey",
      hash: passkeyHash,
    };
  }

  return { valid: false };
}

export const authenticateApiKey: MiddlewareHandler = async (c, next) => {
  const authHeader = c.req.header("authorization");

  // A. Check for Authorization: Bearer <JWT or API key>
  if (authHeader?.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.substring(7).trim();
    if (token.split(".").length === 3) {
      let payload: Record<string, unknown>;
      try {
        payload = (await verify(token, getJwtSecret(), "HS256")) as Record<string, unknown>;
      } catch (err) {
        console.warn("JWT validation failed:", err instanceof Error ? err.message : err);
        return c.json({ error: "Unauthorized", message: "Token is invalid or expired." }, 401);
      }

      if (payload && typeof payload.userId === "string") {
        const apiKeyId = typeof payload.apiKeyId === "string" ? payload.apiKeyId : null;
        const isDemo = Boolean(payload.isDemo);

        if (apiKeyId && !isDemo) {
          try {
            const active = await isApiKeyIdActive(apiKeyId);
            if (!active) {
              return c.json(
                {
                  error: "Unauthorized",
                  message: "Associated API key has been revoked or expired.",
                },
                401,
              );
            }
          } catch (err) {
            console.error("JWT backing key check failed:", err);
            return c.json(
              { error: "Internal Server Error", message: "Authentication validation failed." },
              500,
            );
          }
        }

        if (!isDemo && apiKeyId !== "internal-developer-passkey") {
          try {
            if (await isMonthlyQuotaExceeded(payload.userId)) {
              return c.json(
                { error: "Too Many Requests", message: "Monthly API quota exceeded." },
                429,
              );
            }
          } catch (err) {
            console.error("Monthly quota check failed:", err);
          }
        }

        c.set("apiKeyOwner", payload.userId);
        c.set("apiKeyId", apiKeyId);
        c.set("apiKeyHash", apiKeyId || payload.userId);
        c.set("isDemoKey", isDemo);
        await next();
        return;
      }
    } else if (token) {
      try {
        const hash = sha256Hex(token);
        const keyRow = await lookupApiKeyByHash(hash);
        if (!keyRow) {
          return c.json({ error: "Unauthorized", message: "Invalid or expired API key." }, 401);
        }
        const isDemo = isDemoKeyHash(hash);
        if (!isDemo && (await isMonthlyQuotaExceeded(keyRow.user_id))) {
          return c.json(
            { error: "Too Many Requests", message: "Monthly API quota exceeded." },
            429,
          );
        }
        c.set("apiKeyOwner", keyRow.user_id);
        c.set("apiKeyId", keyRow.id);
        c.set("apiKeyHash", hash);
        c.set("isDemoKey", isDemo);
        await next();
        return;
      } catch (err) {
        console.error("Bearer API key DB query failed:", err);
        return c.json(
          { error: "Internal Server Error", message: "Authentication validation failed." },
          500,
        );
      }
    }
  }

  // B. Check for standard developer x-api-key header
  const xApiKey = c.req.header("x-api-key");
  if (xApiKey) {
    try {
      const hash = sha256Hex(xApiKey);
      const keyRow = await lookupApiKeyByHash(hash);
      if (keyRow) {
        const isDemo = isDemoKeyHash(hash);
        if (!isDemo && (await isMonthlyQuotaExceeded(keyRow.user_id))) {
          return c.json(
            { error: "Too Many Requests", message: "Monthly API quota exceeded." },
            429,
          );
        }
        c.set("apiKeyOwner", keyRow.user_id);
        c.set("apiKeyId", keyRow.id);
        c.set("apiKeyHash", hash);
        c.set("isDemoKey", isDemo);
        await next();
        return;
      }
      if (!(c.req.header("x-passkey") && c.req.header("x-passphrase"))) {
        return c.json({ error: "Unauthorized", message: "Invalid or expired API key." }, 401);
      }
    } catch (err) {
      console.error("x-api-key DB query failed:", err);
      return c.json(
        { error: "Internal Server Error", message: "Authentication validation failed." },
        500,
      );
    }
  }

  // C. Check for internal passkey + passphrase headers (paired on same row)
  const passkey = c.req.header("x-passkey");
  const passphrase = c.req.header("x-passphrase");

  if (!(passkey && passphrase)) {
    return c.json(
      {
        error: "Unauthorized",
        message: "Missing API key. Provide 'x-api-key' or 'Authorization: Bearer <key>'.",
      },
      401,
    );
  }

  try {
    const internal = await validateInternalCredentials(passkey, passphrase);
    if (!(internal.valid && internal.userId)) {
      return c.json(
        {
          error: "Forbidden",
          message: "Invalid passkey or passphrase credentials. Access denied.",
        },
        403,
      );
    }

    c.set("apiKeyOwner", internal.userId);
    c.set("apiKeyId", internal.apiKeyId ?? null);
    c.set("apiKeyHash", internal.hash ?? internal.userId);
    c.set("isDemoKey", Boolean(internal.hash && isDemoKeyHash(internal.hash)));
  } catch (err) {
    console.error("Internal authentication DB query failed:", err);
    return c.json(
      {
        error: "Internal Server Error",
        message: "Authentication validation failed.",
      },
      500,
    );
  }

  await next();
};
