import { apiKeys, db } from "@fidel-tools/db";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { revokeApiKey } from "@/lib/api-keys";
import { auth } from "@/lib/auth";
import { sendApiKeyRevokedEmail } from "@/lib/email";

const uuidSchema = z.string().uuid();

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid API key ID" }, { status: 400 });
  }

  // Fetch key name scoped strictly to the authenticated user
  const [key] = await db
    .select({ name: apiKeys.name })
    .from(apiKeys)
    .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, session.user.id)))
    .limit(1);

  if (!key) {
    return NextResponse.json({ error: "API key not found" }, { status: 404 });
  }

  await revokeApiKey(id, session.user.id);

  // Notify user by email (fire-and-forget)
  sendApiKeyRevokedEmail(session.user.email, key.name).catch(console.error);

  return NextResponse.json({ success: true });
}
