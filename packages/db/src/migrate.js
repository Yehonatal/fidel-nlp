import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

console.log("Running Drizzle migrations...");
try {
  execSync("npx drizzle-kit migrate", {
    cwd: path.resolve(__dirname, ".."),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
  });
  console.log("✅ Database migrations complete!");
} catch (error) {
  console.error("❌ Migration failed:", error);
  process.exit(1);
}
