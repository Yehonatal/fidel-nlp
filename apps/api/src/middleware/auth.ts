import crypto from "crypto";
import type { MiddlewareHandler } from "hono";
import { verify } from "hono/jwt";
import { pool } from "../db.js";

let devEphemeralJwtSecret: string | null = null;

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

function getDemoKeyHash(): string | null {
  const demoKey =
    process.env.DEMO_API_KEY || (process.env.NODE_ENV !== "production" ? "fidel_dev_key_2026" : "");
  return demoKey ? crypto.createHash("sha256").update(demoKey).digest("hex") : null;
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

export const authenticateApiKey: MiddlewareHandler = async (c, next) => {
  const demoKeyHash = getDemoKeyHash();

  // A. Check for Authorization: Bearer <JWT or API key>
  const authHeader = c.req.header("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.substring(7).trim();
    if (token.split(".").length === 3) {
      try {
        const payload = await verify(token, getJwtSecret(), "HS256");
        if (payload && payload.userId) {
          c.set("apiKeyOwner", payload.userId as string);
          c.set("apiKeyId", (payload.apiKeyId as string) || null);
          c.set("apiKeyHash", (payload.apiKeyId as string) || (payload.userId as string));
          c.set("isDemoKey", Boolean(payload.isDemo));
          await next();
          return;
        }
      } catch (err: any) {
        console.warn("JWT validation failed:", err.message || err);
        return c.json(
          {
            error: "Unauthorized",
            message: "Token is invalid or expired.",
          },
          401,
        );
      }
    } else if (token) {
      try {
        const hash = crypto.createHash("sha256").update(token).digest("hex");
        const keyRow = await lookupApiKeyByHash(hash);
        if (!keyRow) {
          return c.json({ error: "Unauthorized", message: "Invalid or expired API key." }, 401);
        }
        c.set("apiKeyOwner", keyRow.user_id);
        c.set("apiKeyId", keyRow.id);
        c.set("apiKeyHash", hash);
        c.set("isDemoKey", Boolean(demoKeyHash && hash === demoKeyHash));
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
      const hash = crypto.createHash("sha256").update(xApiKey).digest("hex");
      const keyRow = await lookupApiKeyByHash(hash);
      if (keyRow) {
        c.set("apiKeyOwner", keyRow.user_id);
        c.set("apiKeyId", keyRow.id);
        c.set("apiKeyHash", hash);
        c.set("isDemoKey", Boolean(demoKeyHash && hash === demoKeyHash));
        await next();
        return;
      }
      // If x-passkey/x-passphrase aren't also supplied, reject invalid x-api-key directly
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

  // C. Check for internal passkey + passphrase headers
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
    const ppHash = crypto.createHash("sha256").update(passphrase).digest("hex");
    const credsCheck = await pool.query("SELECT id FROM internal_auth WHERE passphrase_hash = $1", [
      ppHash,
    ]);

    if (credsCheck.rowCount === 0) {
      return c.json(
        {
          error: "Forbidden",
          message: "Invalid internal passphrase credentials. Access denied.",
        },
        403,
      );
    }
  } catch (err) {
    console.error("Internal credentials database check failed:", err);
    return c.json(
      {
        error: "Internal Server Error",
        message: "Failed to validate credentials.",
      },
      500,
    );
  }

  try {
    const hash = crypto.createHash("sha256").update(passkey).digest("hex");
    const keyRow = await lookupApiKeyByHash(hash);

    if (keyRow) {
      c.set("apiKeyOwner", keyRow.user_id);
      c.set("apiKeyId", keyRow.id);
      c.set("apiKeyHash", hash);
      c.set("isDemoKey", Boolean(demoKeyHash && hash === demoKeyHash));
    } else {
      const checkInternalPasskey = await pool.query(
        "SELECT id FROM internal_auth WHERE passkey_hash = $1",
        [hash],
      );
      if (!checkInternalPasskey.rowCount || checkInternalPasskey.rowCount === 0) {
        return c.json(
          {
            error: "Unauthorized",
            message: "Invalid or expired API key.",
          },
          401,
        );
      }
      c.set("apiKeyOwner", "default-developer");
      c.set("apiKeyId", "internal-developer-passkey");
      c.set("apiKeyHash", hash);
      c.set("isDemoKey", false);
    }
  } catch (err) {
    console.error("Authentication DB query failed:", err);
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
