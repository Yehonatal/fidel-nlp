import dns from "node:dns";
import net from "node:net";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Node.js defaults Happy Eyeballs (`autoSelectFamily`) to 250ms per address,
// which aborts TCP handshakes with ETIMEDOUT on links with >=250ms RTT to Neon.
if (typeof net.setDefaultAutoSelectFamilyAttemptTimeout === "function") {
  net.setDefaultAutoSelectFamilyAttemptTimeout(10_000);
}
if (typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

const RETRYABLE_CONNECT_CODES = new Set([
  "ETIMEDOUT",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT",
]);

function isConnectPhaseError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const cause = (err as { cause?: { code?: string } }).cause;
  const code = cause?.code ?? (err as { code?: string }).code;
  return typeof code === "string" && RETRYABLE_CONNECT_CODES.has(code);
}

neonConfig.fetchFunction = async (input: RequestInfo | URL, init?: RequestInit) => {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fetch(input, init);
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isConnectPhaseError(err)) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 250));
        continue;
      }
      throw err;
    }
  }

  throw lastError;
};

const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle({ client: sql, schema });
