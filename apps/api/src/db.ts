import "dotenv/config";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.warn("WARNING: DATABASE_URL is not set. Database operations will fail.");
}

const isLocal =
  !connectionString ||
  connectionString.includes("localhost") ||
  connectionString.includes("127.0.0.1");

export const pool = new Pool({
  connectionString,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
  ssl: isLocal
    ? false
    : {
        rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
      },
});

pool.on("error", (err) => {
  console.error("Unexpected idle PostgreSQL client error:", err);
});

async function createCoreTables(client: pg.PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS subscribers (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      email_verified BOOLEAN NOT NULL DEFAULT false,
      image TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      tier TEXT NOT NULL DEFAULT 'free',
      monthly_quota INTEGER NOT NULL DEFAULT 10000
    );
  `);

  await client.query(`
    DO $$ BEGIN
      CREATE TYPE api_key_status AS ENUM ('active', 'revoked');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS api_keys (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      key_hash TEXT UNIQUE NOT NULL,
      key_prefix TEXT NOT NULL,
      status api_key_status NOT NULL DEFAULT 'active',
      last_used_at TIMESTAMP,
      expires_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
}

async function createAuthAndUsageTables(client: pg.PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS internal_auth (
      id SERIAL PRIMARY KEY,
      passkey_hash TEXT UNIQUE NOT NULL,
      passphrase_hash TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  await client.query(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      token_hash TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      api_key_id UUID REFERENCES api_keys(id) ON DELETE CASCADE,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await client.query(
    "CREATE INDEX IF NOT EXISTS refresh_tokens_user_id_idx ON refresh_tokens (user_id);",
  );
  await client.query(
    "CREATE INDEX IF NOT EXISTS refresh_tokens_api_key_id_idx ON refresh_tokens (api_key_id);",
  );
  await client.query(
    "CREATE INDEX IF NOT EXISTS refresh_tokens_expires_at_idx ON refresh_tokens (expires_at);",
  );

  await client.query(`
    CREATE TABLE IF NOT EXISTS usage_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      api_key_id UUID REFERENCES api_keys(id) ON DELETE SET NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT NOT NULL,
      method TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      latency_ms INTEGER,
      tokens_processed INTEGER DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
  await client.query("CREATE INDEX IF NOT EXISTS usage_logs_user_id_idx ON usage_logs (user_id);");
  await client.query(
    "CREATE INDEX IF NOT EXISTS usage_logs_created_at_idx ON usage_logs (created_at);",
  );
}

async function seedApiKey(
  client: pg.PoolClient,
  userId: string,
  name: string,
  rawKey: string,
): Promise<void> {
  const hash = crypto.createHash("sha256").update(rawKey).digest("hex");
  const prefix = rawKey.slice(0, 10);
  await client.query(
    `INSERT INTO api_keys (user_id, name, key_hash, key_prefix)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (key_hash) DO NOTHING`,
    [userId, name, hash, prefix],
  );
}

async function seedDevAndInternalCredentials(client: pg.PoolClient): Promise<void> {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    await client.query(`
      INSERT INTO users (id, name, email)
      VALUES ('default-developer', 'Default Developer', 'default@fidel.tools')
      ON CONFLICT (id) DO NOTHING;
    `);
    await seedApiKey(
      client,
      "default-developer",
      "Default Developer Key",
      process.env.DEMO_API_KEY || "fidel_dev_key_2026",
    );
    await seedApiKey(
      client,
      "default-developer",
      "Lab Application Key",
      process.env.LAB_API_KEY || "fidel_lab_key_2026",
    );
  }

  const passkey = process.env.INTERNAL_PASSKEY || (isProd ? "" : "fidel_passkey_2026_secure_key");
  const passphrase =
    process.env.INTERNAL_PASSPHRASE || (isProd ? "" : "ethiopian_nlp_pipeline_is_running_smoothly");

  if (passkey && passphrase) {
    // Ensure backing system user exists even in production so refresh_tokens and usage_logs FKs succeed
    await client.query(`
      INSERT INTO users (id, name, email, tier, monthly_quota)
      VALUES ('default-developer', 'Internal Service', 'internal@fidel.tools', 'enterprise', 10000000)
      ON CONFLICT (id) DO NOTHING;
    `);

    const passkeyHash = crypto.createHash("sha256").update(passkey).digest("hex");
    const passphraseHash = crypto.createHash("sha256").update(passphrase).digest("hex");

    await client.query(
      `INSERT INTO internal_auth (passkey_hash, passphrase_hash)
       VALUES ($1, $2)
       ON CONFLICT (passkey_hash) DO NOTHING`,
      [passkeyHash, passphraseHash],
    );
  }
}

export async function initDb(): Promise<void> {
  const client = await pool.connect();
  try {
    await createCoreTables(client);
    await createAuthAndUsageTables(client);
    await seedDevAndInternalCredentials(client);
    console.log("Database tables initialized successfully.");
  } catch (err) {
    console.error("Failed to initialize database:", err);
    throw err;
  } finally {
    client.release();
  }
}
