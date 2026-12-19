import { Hono } from "hono";
import { z } from "zod";
import { pool } from "../db.js";
import { getClientIp, rateLimiter } from "../middleware/rateLimiter.js";

const notifyRouter = new Hono();

const subscribeSchema = z.object({
  email: z.string().trim().email().max(255),
});

notifyRouter.use(
  "/",
  rateLimiter({
    windowMs: 60 * 1000,
    max: 10,
    keyGenerator: (c) => `notify:${getClientIp(c)}`,
  }),
);

notifyRouter.post("/", async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const parseResult = subscribeSchema.safeParse(body);
    if (!parseResult.success) {
      return c.json({ error: "Invalid email address" }, 400);
    }

    const emailLower = parseResult.data.email.toLowerCase();

    await pool.query("INSERT INTO subscribers (email) VALUES ($1) ON CONFLICT (email) DO NOTHING", [
      emailLower,
    ]);

    return c.json({ success: true, message: "Subscribed successfully" }, 200);
  } catch (error) {
    console.error("Subscription endpoint error:", error);
    return c.json({ error: "Internal server error" }, 500);
  }
});

export default notifyRouter;
