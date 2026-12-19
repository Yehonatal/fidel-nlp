import assert from "node:assert/strict";
import { test } from "node:test";
import { Hono } from "hono";

process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;

const { app, isLocalhostHeader } = await import("../dist/index.js");
const { formatWindowDuration, getClientIp, rateLimiter } = await import(
  "../dist/middleware/rateLimiter.js"
);
const { timingSafeHashEquals } = await import("../dist/middleware/auth.js");
const { weighTermsSchema } = await import("../dist/routes/nlp.js");

test("isLocalhostHeader strictly matches localhost and loopback", () => {
  assert.equal(isLocalhostHeader("localhost"), true);
  assert.equal(isLocalhostHeader("localhost:3000"), true);
  assert.equal(isLocalhostHeader("127.0.0.1:3001"), true);
  assert.equal(isLocalhostHeader("localhost.evil.com"), false);
  assert.equal(isLocalhostHeader("api.fidel.tools"), false);
  assert.equal(isLocalhostHeader(undefined), false);
});

test("formatWindowDuration produces readable units", () => {
  assert.equal(formatWindowDuration(60 * 60 * 1000), "1 hour(s)");
  assert.equal(formatWindowDuration(15 * 60 * 1000), "15 minute(s)");
  assert.equal(formatWindowDuration(60 * 1000), "1 minute(s)");
  assert.equal(formatWindowDuration(30 * 1000), "30 second(s)");
});

test("getClientIp prefers edge headers and rightmost x-forwarded-for hop", () => {
  const testApp = new Hono();
  testApp.get("/ip", (c) => c.text(getClientIp(c)));

  return (async () => {
    const r1 = await testApp.request("/ip", {
      headers: { "x-forwarded-for": "spoofed.ip, 203.0.113.5" },
    });
    assert.equal(await r1.text(), "203.0.113.5");

    const r2 = await testApp.request("/ip", {
      headers: { "x-real-ip": "198.51.100.7", "x-forwarded-for": "1.2.3.4" },
    });
    assert.equal(await r2.text(), "198.51.100.7");

    const r3 = await testApp.request("/ip", {
      headers: { "cf-connecting-ip": "192.0.2.1", "x-real-ip": "198.51.100.7" },
    });
    assert.equal(await r3.text(), "192.0.2.1");

    const r4 = await testApp.request("/ip");
    assert.equal(await r4.text(), "ip-unknown");
  })();
});

test("rateLimiter instances maintain isolated buckets", async () => {
  const limiterA = rateLimiter({
    windowMs: 60_000,
    max: 1,
    keyGenerator: () => "shared-key",
  });
  const limiterB = rateLimiter({
    windowMs: 60_000,
    max: 1,
    keyGenerator: () => "shared-key",
  });

  const testApp = new Hono();
  testApp.use("/a", limiterA);
  testApp.use("/b", limiterB);
  testApp.get("/a", (c) => c.text("ok"));
  testApp.get("/b", (c) => c.text("ok"));

  assert.equal((await testApp.request("/a")).status, 200);
  assert.equal((await testApp.request("/a")).status, 429);
  // Bucket B must NOT be affected by Bucket A even with the same windowMs and key
  assert.equal((await testApp.request("/b")).status, 200);
});

test("timingSafeHashEquals compares strings accurately", () => {
  assert.equal(timingSafeHashEquals("secret-key", "secret-key"), true);
  assert.equal(timingSafeHashEquals("secret-key", "secret-kez"), false);
  assert.equal(timingSafeHashEquals("short", "much-longer-string"), false);
});

test("weighTermsSchema rejects mismatched (type, index) shapes", () => {
  const docIndex = {
    corpus_size: 1,
    corpus_word_count: { d1: 2 },
    words: { ሰላም: [{ d1: 1 }] },
  };
  const queryIndex = {
    corpus_size: 1,
    corpus_word_count: 2,
    words: { ሰላም: 1 },
  };

  assert.equal(weighTermsSchema.safeParse({ type: "doc", index: docIndex }).success, true);
  assert.equal(weighTermsSchema.safeParse({ type: "query", index: queryIndex }).success, true);
  assert.equal(weighTermsSchema.safeParse({ type: "doc", index: queryIndex }).success, false);
  assert.equal(weighTermsSchema.safeParse({ type: "query", index: docIndex }).success, false);
});

test("API root reports 0.4.6 and /api/v1/auth validates body types", async () => {
  const rootRes = await app.request("/");
  assert.equal(rootRes.status, 200);
  const rootJson = await rootRes.json();
  assert.equal(rootJson.version, "0.4.6");

  const badTokenRes = await app.request("/api/v1/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ passkey: 123, passphrase: {} }),
  });
  assert.equal(badTokenRes.status, 400);

  const badRefreshRes = await app.request("/api/v1/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: ["not-a-string"] }),
  });
  assert.equal(badRefreshRes.status, 400);

  const badRevokeRes = await app.request("/api/v1/auth/revoke", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{invalid json",
  });
  assert.equal(badRevokeRes.status, 400);
});
