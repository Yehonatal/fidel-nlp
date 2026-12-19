import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
  const cookieStore = await cookies();
  const hasAccess = Boolean(cookieStore.get("accessToken")?.value);
  const hasRefresh = Boolean(cookieStore.get("refreshToken")?.value);
  return NextResponse.json({ authenticated: hasAccess || hasRefresh });
}
