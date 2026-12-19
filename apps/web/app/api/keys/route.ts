import { headers } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createApiKey, listApiKeys } from "@/lib/api-keys";
import { auth } from "@/lib/auth";
import { sendApiKeyCreatedEmail } from "@/lib/email";

const MAX_ACTIVE_KEYS_PER_USER = 20;

const CreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  expiresAt: z.string().datetime().optional(),
});

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const keys = await listApiKeys(session.user.id);
  return NextResponse.json({ keys });
}

export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existingKeys = await listApiKeys(session.user.id);
  const activeCount = existingKeys.filter((k) => k.status === "active").length;
  if (activeCount >= MAX_ACTIVE_KEYS_PER_USER) {
    return NextResponse.json(
      { error: `Maximum of ${MAX_ACTIVE_KEYS_PER_USER} active API keys allowed.` },
      { status: 400 },
    );
  }

  const { name, expiresAt } = parsed.data;
  const result = await createApiKey(
    session.user.id,
    name,
    expiresAt ? new Date(expiresAt) : undefined,
  );

  // Notify user by email (fire-and-forget)
  sendApiKeyCreatedEmail(session.user.email, name, result.prefix).catch(console.error);

  // Return raw key only here — can never be retrieved again
  return NextResponse.json({ key: result }, { status: 201 });
}
