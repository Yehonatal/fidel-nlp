import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { prettyJSON } from "hono/pretty-json";
import { initDb } from "./db.js";
import { globalIpLimiter } from "./middleware/rateLimiter.js";
import authRouter from "./routes/auth.js";
import nlpRouter from "./routes/nlp.js";
import notifyRouter from "./routes/notify.js";

const DEFAULT_CORS_ORIGINS = [
  "https://fidel.tools",
  "https://fidel-nlp.vercel.app",
  "http://localhost:3000",
  "http://localhost:3001",
];

function resolveCorsOrigin(): string | string[] {
  const raw = process.env.CORS_ORIGINS;
  if (raw) {
    const trimmed = raw.trim();
    if (trimmed === "*") return "*";
    return trimmed
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return DEFAULT_CORS_ORIGINS;
}

export function isLocalhostHeader(host?: string): boolean {
  if (!host) return false;
  return (
    host === "localhost" ||
    host.startsWith("localhost:") ||
    host === "127.0.0.1" ||
    host.startsWith("127.0.0.1:")
  );
}

export const app = new Hono();

// Global Middlewares — mount CORS before rate limiter so 429 responses include CORS headers
app.use(
  "*",
  cors({
    origin: resolveCorsOrigin(),
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "x-api-key", "Authorization", "x-passkey", "x-passphrase"],
  }),
);
app.use(
  "*",
  bodyLimit({
    maxSize: 2 * 1024 * 1024,
    onError: (c) =>
      c.json({ error: "Payload Too Large", message: "Request body exceeds 2 MB." }, 413),
  }),
);
app.use("*", globalIpLimiter);
app.use("*", logger());
app.use("*", prettyJSON());

// Mount active sub-routers
app.route("/api/v1/notify", notifyRouter);
app.route("/notify", notifyRouter);
app.route("/api/v1/nlp", nlpRouter);
app.route("/api/v1/auth", authRouter);

// Base health check & status endpoint
app.get("/", (c) => {
  return c.json({
    name: "fidel-tools-api",
    description:
      "ፊደል (Fidel) Tools is a developer-first suite of high-performance natural language processing APIs built specifically for Ethiopic languages.",
    version: "0.4.5",
    status: "operational",
    documentation: "/docs",
    endpoints: {
      health: { path: "/", method: "GET", status: "active" },
      docs: { path: "/docs", method: "GET", status: "active" },
      languages: { path: "/api/v1/nlp/languages", method: "GET", status: "active" },
      pipeline: { path: "/api/v1/nlp/pipeline", method: "POST", status: "active" },
      normalize: { path: "/api/v1/nlp/normalize", method: "POST", status: "active" },
      tokenize: { path: "/api/v1/nlp/tokenize", method: "POST", status: "active" },
      stopwords: { path: "/api/v1/nlp/remove-stopwords", method: "POST", status: "active" },
      stem: { path: "/api/v1/nlp/stem", method: "POST", status: "active" },
      transliterate: { path: "/api/v1/nlp/transliterate", method: "POST", status: "active" },
      lexicalAnalyze: { path: "/api/v1/nlp/lexical-analyze", method: "POST", status: "active" },
      indexDocuments: { path: "/api/v1/nlp/index-documents", method: "POST", status: "active" },
      indexQuery: { path: "/api/v1/nlp/index-query", method: "POST", status: "active" },
      weighTerms: { path: "/api/v1/nlp/weigh-terms", method: "POST", status: "active" },
    },
  });
});

// Redirect /docs to the web application documentation page
app.get("/docs", (c) => {
  const host = c.req.header("host");
  const frontendUrl =
    process.env.FRONTEND_URL ||
    (isLocalhostHeader(host) ? "http://localhost:3000" : "https://fidel.tools");
  return c.redirect(`${frontendUrl}/docs`);
});

// Unhandled error recovery handler
app.onError((err, c) => {
  console.error("Unhandled API Exception:", err);
  const message =
    process.env.NODE_ENV === "production" ? "An unexpected error occurred" : err.message;
  return c.json({ error: "Internal Server Error", message }, 500);
});

async function startServer() {
  if (process.env.DATABASE_URL) {
    try {
      await initDb();
    } catch (err) {
      console.error("Fatal database initialization failure:", err);
      process.exit(1);
    }
  } else {
    console.warn("Skipping initDb(): DATABASE_URL is not configured.");
  }

  const port = process.env.PORT ? Number.parseInt(process.env.PORT, 10) : 3000;
  console.log(`Server listening on port ${port}`);
  serve({
    fetch: app.fetch,
    port,
  });
}

if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
  startServer();
}

export default app;
