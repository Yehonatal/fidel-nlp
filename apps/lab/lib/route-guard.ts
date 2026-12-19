import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";

export const MAX_LAB_TEXT_LENGTH = 100_000;
export const MAX_LAB_DOCS = 100;

export async function requireLabAuth(): Promise<NextResponse | null> {
  const cookieStore = await cookies();
  const reqHeaders = await headers();

  const hasSessionCookie =
    Boolean(cookieStore.get("accessToken")?.value) ||
    Boolean(cookieStore.get("refreshToken")?.value);
  const hasPassHeaders =
    Boolean(reqHeaders.get("x-passkey")?.trim()) && Boolean(reqHeaders.get("x-passphrase")?.trim());

  if (!(hasSessionCookie || hasPassHeaders)) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required to access Lab API routes." },
      { status: 401 },
    );
  }

  return null;
}

export async function readBoundedJson<T = unknown>(
  req: Request,
  maxBytes = 1_000_000,
): Promise<{ data?: T; errorResponse?: NextResponse }> {
  const contentLength = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return {
      errorResponse: NextResponse.json(
        { error: "Payload Too Large", message: "Request body exceeds allowed size." },
        { status: 413 },
      ),
    };
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return {
      errorResponse: NextResponse.json({ error: "Failed to read request body" }, { status: 400 }),
    };
  }

  if (rawText.length > maxBytes) {
    return {
      errorResponse: NextResponse.json(
        { error: "Payload Too Large", message: "Request body exceeds allowed size." },
        { status: 413 },
      ),
    };
  }

  try {
    return { data: JSON.parse(rawText) as T };
  } catch {
    return {
      errorResponse: NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }),
    };
  }
}
