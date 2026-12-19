import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

if (process.env.NODE_ENV === "production") {
  console.error("❌ Refusing to run destructive reset script in NODE_ENV=production.");
  process.exit(1);
}

if (!process.argv.includes("--force-reset")) {
  console.error(
    "❌ This script DROPS all database tables. Pass --force-reset explicitly if you intend to wipe the database.",
  );
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, "../../../apps/web/.env.local");

let databaseUrl = process.env.DATABASE_URL || "";

if (!databaseUrl && fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const match = line.match(/^\s*DATABASE_URL\s*=\s*["']?(.*?)["']?\s*$/);
    if (match) {
      databaseUrl = match[1];
      break;
    }
  }
}

if (!databaseUrl) {
  console.error("❌ DATABASE_URL not found in environment or apps/web/.env.local");
  process.exit(1);
}

console.log("Connecting directly to database...");
const sql = neon(databaseUrl);

const tablesToDrop = [
  "refresh_tokens",
  "accounts",
  "api_keys",
  "sessions",
  "usage_aggregates",
  "usage_logs",
  "users",
  "verifications",
  "subscribers",
  "internal_auth",
];

console.log("Cleaning up existing tables...");
for (const table of tablesToDrop) {
  try {
    await sql(`DROP TABLE IF EXISTS "${table}" CASCADE;`);
    console.log(`Dropped table "${table}" (if existed)`);
  } catch (err) {
    console.warn(`Could not drop table "${table}":`, err instanceof Error ? err.message : err);
  }
}

try {
  await sql('DROP TYPE IF EXISTS "api_key_status" CASCADE;');
  console.log('Dropped type "api_key_status" (if existed)');
} catch (err) {
  console.warn("Could not drop type:", err instanceof Error ? err.message : err);
}

const migrationFiles = ["0000_thankful_titanium_man.sql", "0001_sync_schema.sql"];
const migrationsDir = path.resolve(__dirname, "../migrations");

async function run() {
  for (const file of migrationFiles) {
    const sqlFilePath = path.join(migrationsDir, file);
    if (!fs.existsSync(sqlFilePath)) {
      throw new Error(`Migration SQL file not found: ${sqlFilePath}`);
    }
    const sqlContent = fs.readFileSync(sqlFilePath, "utf-8");
    const statements = sqlContent
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);

    console.log(`\nExecuting ${statements.length} statement(s) from ${file}...`);
    for (let i = 0; i < statements.length; i++) {
      await sql(statements[i]);
      console.log(`  ✅ [${i + 1}/${statements.length}]`);
    }
  }
  console.log("\n🎉 Database tables created successfully from scratch!");
}

run().catch((err) => {
  console.error("❌ Migration execution failed:", err);
  process.exit(1);
});
