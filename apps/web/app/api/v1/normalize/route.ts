import {
  felig_transliterate,
  normalize,
  removeStopwords,
  sentenceTokenize,
  stem,
} from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";
import { type NextRequest, NextResponse } from "next/server";
import { withApiAuth } from "@/lib/api-auth";

const MAX_TEXT_LENGTH = 100_000;

export async function POST(req: NextRequest) {
  return withApiAuth(req, async () => {
    let body: { text?: unknown; steps?: unknown };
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

    const pipelineSteps = Array.isArray(steps)
      ? steps
      : ["normalize", "tokenize", "stopwords", "stem"];
    const result: Record<string, unknown> = { input: text, lang: "am" };
    let current = text;

    if (pipelineSteps.includes("normalize")) {
      current = normalize(current, amPack);
      result.normalized = current;
    }
    if (pipelineSteps.includes("tokenize")) {
      result.sentences = sentenceTokenize(current, amPack);
      result.tokens = current.split(/\s+/).filter(Boolean);
    }
    if (pipelineSteps.includes("stopwords")) {
      current = removeStopwords(current, amPack);
      result.stopwordsRemoved = current;
    }
    if (pipelineSteps.includes("stem")) {
      const tokenList = current.split(/\s+/).filter(Boolean);
      result.stems = tokenList.map((w: string) => stem(w, amPack));
    }

    return NextResponse.json({ result });
  });
}
