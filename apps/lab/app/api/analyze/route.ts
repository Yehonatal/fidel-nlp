import { type NextRequest, NextResponse } from "next/server";
import { nlp } from "@/lib/nlp";
import { MAX_LAB_TEXT_LENGTH, readBoundedJson, requireLabAuth } from "@/lib/route-guard";

export async function POST(req: NextRequest) {
  const authError = await requireLabAuth();
  if (authError) return authError;

  const { data: body, errorResponse } = await readBoundedJson<{ text?: unknown }>(req);
  if (errorResponse) return errorResponse;

  try {
    const text = body?.text;
    if (typeof text !== "string" || text.length > MAX_LAB_TEXT_LENGTH) {
      return NextResponse.json({ error: "Missing or invalid text input" }, { status: 400 });
    }

    const normalized = nlp.normalize(text);
    const lexed = nlp.lexAnalyze(normalized);
    const cleaned = nlp.removeStopwords(lexed);
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    const stems = tokens.map((w) => nlp.stem(w));

    const freq: Record<string, number> = {};
    for (const s of stems) {
      freq[s] = (freq[s] || 0) + 1;
    }
    const topKeywords = Object.entries(freq)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 20);

    const transliterated = nlp.feligTransliterate(cleaned, "am");
    const rawWordsCount = text.split(/\s+/).filter(Boolean).length;

    return NextResponse.json({
      wordCount: {
        raw: rawWordsCount,
        afterProcessing: tokens.length,
      },
      topKeywords,
      transliterated,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An error occurred" },
      { status: 500 },
    );
  }
}
