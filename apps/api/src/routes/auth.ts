import crypto from "node:crypto";
import { Hono } from "hono";
import { sign } from "hono/jwt";
import { z } from "zod";
import { pool } from "../db.js";
import {
  getJwtSecret,
  isDemoKeyHash,
  isDemoKeyValue,
  sha256Hex,
  validateInternalCredentials,
} from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/rateLimiter.js";

const authRouter = new Hono();

authRouter.use("*", authRateLimiter);

const tokenRequestSchema = z.object({
  passkey: z.string().min(1).max(512),
  passphrase: z.string().min(1).max(512),
});

const refreshRequestSchema = z.object({
  refreshToken: z.string().min(1).max(512),
});

// ── 1. POST /token ─────────────────────────────────────────────────────────────
authRouter.post("/token", async (c) => {
  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: "Bad Request", message: "Invalid JSON body" }, 400);
  }

  const parsed = tokenRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: "BadRequest",
        message: "Request body must include non-empty string 'passkey' and 'passphrase'.",
      },
      400,
    );
  }

  const { passkey, passphrase } = parsed.data;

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

    const dbApiKeyId =
      internal.apiKeyId && internal.apiKeyId !== "internal-developer-passkey"
        ? internal.apiKeyId
        : null;

    const tokenPayload = {
      userId: internal.userId,
      apiKeyId: dbApiKeyId,
      isDemo: isDemoKeyValue(passkey),
      exp: Math.floor(Date.now() / 1000) + 15 * 60,
    };
    const accessToken = await sign(tokenPayload, getJwtSecret());

    const rawRefreshToken = crypto.randomUUID();
    const refreshHash = sha256Hex(rawRefreshToken);
    const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await pool.query(
      "INSERT INTO refresh_tokens (token_hash, user_id, api_key_id, expires_at) VALUES ($1, $2, $3, $4)",
      [refreshHash, internal.userId, dbApiKeyId, refreshExpiresAt],
    );

    if (dbApiKeyId) {
      pool
        .query("UPDATE api_keys SET last_used_at = NOW() WHERE id = $1", [dbApiKeyId])
        .catch((err) => console.error("Failed to update api_keys.last_used_at:", err));
    }

    return c.json({
      accessToken,
      refreshToken: rawRefreshToken,
      expiresAt: tokenPayload.exp * 1000,
    });
  } catch (err) {
    console.error("Token exchange failed:", err);
    return c.json({ error: "Internal Server Error", message: "Failed to generate tokens." }, 500);
  }
});

// ── 2. POST /refresh ───────────────────────────────────────────────────────────
authRouter.post("/refresh", async (c) => {
  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: "Bad Request", message: "Invalid JSON body" }, 400);
  }

  const parsed = refreshRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: "BadRequest",
        message: "Request body must include a non-empty string 'refreshToken'.",
      },
      400,
    );
  }

  const { refreshToken } = parsed.data;
  const client = await pool.connect();

  try {
    const refreshHash = sha256Hex(refreshToken);

    await client.query("BEGIN");

    const tokenCheck = await client.query(
      "DELETE FROM refresh_tokens WHERE token_hash = $1 RETURNING id, user_id, api_key_id, expires_at",
      [refreshHash],
    );

    if (tokenCheck.rowCount === 0) {
      await client.query("ROLLBACK");
      return c.json({ error: "Unauthorized", message: "Invalid refresh token." }, 401);
    }

    const { user_id, api_key_id, expires_at } = tokenCheck.rows[0];

    if (new Date(expires_at) < new Date()) {
      await client.query("COMMIT");
      return c.json({ error: "Unauthorized", message: "Refresh token has expired." }, 401);
    }

    let isDemo = false;
    if (api_key_id) {
      const apiKeyCheck = await client.query(
        `SELECT key_hash
         FROM api_keys
         WHERE id = $1
           AND status = 'active'
           AND (expires_at IS NULL OR expires_at > NOW())`,
        [api_key_id],
      );
      if (apiKeyCheck.rowCount === 0) {
        await client.query("COMMIT");
        return c.json(
          { error: "Unauthorized", message: "Associated API key has been revoked or expired." },
          401,
        );
      }
      isDemo = isDemoKeyHash(apiKeyCheck.rows[0].key_hash);
    }

    const newRawRefreshToken = crypto.randomUUID();
    const newRefreshHash = sha256Hex(newRawRefreshToken);
    const refreshExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await client.query(
      "INSERT INTO refresh_tokens (token_hash, user_id, api_key_id, expires_at) VALUES ($1, $2, $3, $4)",
      [newRefreshHash, user_id, api_key_id, refreshExpiresAt],
    );

    await client.query("COMMIT");

    const tokenPayload = {
      userId: user_id,
      apiKeyId: api_key_id,
      isDemo,
      exp: Math.floor(Date.now() / 1000) + 15 * 60,
    };
    const accessToken = await sign(tokenPayload, getJwtSecret());

    return c.json({
      accessToken,
      refreshToken: newRawRefreshToken,
      expiresAt: tokenPayload.exp * 1000,
    });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Token refresh failed:", err);
    return c.json({ error: "Internal Server Error", message: "Failed to refresh tokens." }, 500);
  } finally {
    client.release();
  }
});

// ── 3. POST /revoke ────────────────────────────────────────────────────────────
authRouter.post("/revoke", async (c) => {
  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: "Bad Request", message: "Invalid JSON body" }, 400);
  }

  const parsed = refreshRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        error: "BadRequest",
        message: "Request body must include a non-empty string 'refreshToken'.",
      },
      400,
    );
  }

  try {
    const refreshHash = sha256Hex(parsed.data.refreshToken);
    await pool.query("DELETE FROM refresh_tokens WHERE token_hash = $1", [refreshHash]);
    return c.json({ success: true, message: "Token successfully revoked." });
  } catch (err) {
    console.error("Token revocation failed:", err);
    return c.json({ error: "Internal Server Error", message: "Failed to revoke token." }, 500);
  }
});

export default authRouter;
