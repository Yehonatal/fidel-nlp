import { normalize, removeStopwords, sentenceTokenize, stem } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";
import { type NextRequest, NextResponse } from "next/server";
import { withApiAuth } from "@/lib/api-auth";

const MAX_TEXT_LENGTH = 100_000;

export async function POST(req: NextRequest) {
  return withApiAuth(req, async () => {
    let body: { text?: unknown; steps?: unknown; lang?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const { text, steps } = body;

    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Body must include { text: string }" }, { status: 400 });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: `Text exceeds maximum length of ${MAX_TEXT_LENGTH} characters` },
        { status: 400 },
      );
    }

    // When `steps` is omitted, perform normalize-only matching apps/api's contract
    if (!Array.isArray(steps)) {
      const normalized = normalize(text, amPack);
      return NextResponse.json({ input: text, normalized, lang: "am" });
    }

    const result: Record<string, unknown> = { input: text, lang: "am" };
    let current = text;

    if (steps.includes("normalize")) {
      current = normalize(current, amPack);
      result.normalized = current;
    }
    if (steps.includes("tokenize")) {
      result.sentences = sentenceTokenize(current, amPack);
      result.tokens = current.split(/\s+/).filter(Boolean);
    }
    if (steps.includes("stopwords")) {
      current = removeStopwords(current, amPack);
      result.stopwordsRemoved = current;
    }
    if (steps.includes("stem")) {
      const tokenList = current.split(/\s+/).filter(Boolean);
      result.stems = tokenList.map((w: string) => stem(w, amPack));
    }

    return NextResponse.json({ result });
  });
}
