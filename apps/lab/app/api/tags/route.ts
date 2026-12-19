import { type NextRequest, NextResponse } from "next/server";
import { nlp } from "@/lib/nlp";
import { MAX_LAB_TEXT_LENGTH, readBoundedJson, requireLabAuth } from "@/lib/route-guard";

export async function POST(req: NextRequest) {
  const authError = await requireLabAuth();
  if (authError) return authError;

  const { data: body, errorResponse } = await readBoundedJson<{
    text?: unknown;
    limit?: unknown;
  }>(req);
  if (errorResponse) return errorResponse;

  try {
    const text = body?.text;
    const rawLimit = typeof body?.limit === "number" ? body.limit : 8;
    const limit = Math.max(1, Math.min(50, Math.floor(rawLimit)));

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
      if (s.length > 1) {
        freq[s] = (freq[s] || 0) + 1;
      }
    }

    const tags = Object.entries(freq)
      .sort(([, a], [, b]) => b - a)
      .slice(0, limit)
      .map(([stem, count]) => {
        const rawWords = text.split(/\s+/).filter((w) => {
          try {
            return nlp.stem(nlp.normalize(w)) === stem;
          } catch {
            return false;
          }
        });
        return {
          tag: stem,
          count,
          examples: Array.from(new Set(rawWords)).slice(0, 3),
        };
      });

    return NextResponse.json({ tags });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An error occurred" },
      { status: 500 },
    );
  }
}
