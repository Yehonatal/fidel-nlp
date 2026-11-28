import { sentenceTokenize } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";
import { type NextRequest, NextResponse } from "next/server";
import { withApiAuth } from "@/lib/api-auth";

const MAX_TEXT_LENGTH = 100_000;

export async function POST(req: NextRequest) {
  return withApiAuth(req, async () => {
    let body: { text?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const { text } = body;

    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Body must include { text: string }" }, { status: 400 });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Text exceeds maximum length of ${MAX_TEXT_LENGTH} characters` },
        { status: 400 },
      );
    }

    const sentences = sentenceTokenize(text, amPack);
    const words = text.split(/\s+/).filter(Boolean);

    return NextResponse.json({ input: text, sentences, words, lang: "am" });
  });
}
