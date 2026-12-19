import { type NextRequest, NextResponse } from "next/server";
import { nlp } from "@/lib/nlp";
import { MAX_LAB_DOCS, readBoundedJson, requireLabAuth } from "@/lib/route-guard";

export async function POST(req: NextRequest) {
  const authError = await requireLabAuth();
  if (authError) return authError;

  const { data: body, errorResponse } = await readBoundedJson<{
    documents?: Array<{ id: string; content: string }>;
  }>(req);
  if (errorResponse) return errorResponse;

  try {
    const documents = body?.documents;
    if (!Array.isArray(documents) || documents.length > MAX_LAB_DOCS) {
      return NextResponse.json({ error: "Missing or invalid documents array" }, { status: 400 });
    }

    const startTime = Date.now();
    let totalTokens = 0;
    const invertedIndex: Record<string, Array<{ id: string; count: number }>> = {};
    const unreducedTokens: string[] = [];

    for (const doc of documents) {
      if (!doc || typeof doc.id !== "string" || typeof doc.content !== "string") continue;
      const normalized = nlp.normalize(doc.content);
      const lexed = nlp.lexAnalyze(normalized);
      const cleaned = nlp.removeStopwords(lexed);
      const tokens = cleaned.split(/\s+/).filter(Boolean);
      totalTokens += tokens.length;

      for (const w of tokens) {
        const stemmed = nlp.stem(w);
        if (!stemmed) continue;

        if (stemmed === w && w.length > 3) {
          unreducedTokens.push(w);
        }

        if (!invertedIndex[stemmed]) {
          invertedIndex[stemmed] = [];
        }

        const docEntry = invertedIndex[stemmed].find((entry) => entry.id === doc.id);
        if (docEntry) {
          docEntry.count++;
        } else {
          invertedIndex[stemmed].push({ id: doc.id, count: 1 });
        }
      }
    }

    const elapsedMs = Date.now() - startTime;
    const uniqueStems = Object.keys(invertedIndex).length;
    const uniqueUnreduced = Array.from(new Set(unreducedTokens)).slice(0, 50);

    return NextResponse.json({
      invertedIndex,
      stats: {
        totalDocuments: documents.length,
        totalTokensProcessed: totalTokens,
        uniqueStemsCount: uniqueStems,
        processingTimeMs: elapsedMs,
        unreducedTokens: uniqueUnreduced,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An error occurred" },
      { status: 500 },
    );
  }
}
