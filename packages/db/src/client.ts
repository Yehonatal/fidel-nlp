import dns from "node:dns";
import net from "node:net";
import { type NeonQueryFunction, neon, neonConfig } from "@neondatabase/serverless";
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

// Only retry errors guaranteed to happen before an HTTP request body is sent
const RETRYABLE_CONNECT_CODES = new Set([
  "ECONNREFUSED",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "ENOTFOUND",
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

let _sql: NeonQueryFunction<false, false> | undefined;

function getSql(): NeonQueryFunction<false, false> {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error(
        "No database connection string was provided to `neon()`. Perhaps an environment variable has not been set?",
      );
    }
    _sql = neon(url);
  }
  return _sql;
}

const lazySql = Object.assign(
  (...args: Parameters<NeonQueryFunction<false, false>>) => getSql()(...args),
  {
    query: (queryText: string, params?: unknown[], options?: unknown) => {
      const sql = getSql() as NeonQueryFunction<false, false> & {
        query?: (q: string, p?: unknown[], o?: unknown) => unknown;
      };
      return sql.query
        ? sql.query(queryText, params, options)
        : (sql as unknown as (q: string, p?: unknown[], o?: unknown) => unknown)(
            queryText,
            params,
            options,
          );
    },
    transaction: (...args: Parameters<NeonQueryFunction<false, false>["transaction"]>) =>
      getSql().transaction(...args),
  },
) as unknown as NeonQueryFunction<false, false>;

export const db = drizzle({ client: lazySql, schema });
