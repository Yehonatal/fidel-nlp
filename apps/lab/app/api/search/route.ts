import { type NextRequest, NextResponse } from "next/server";
import { callFidelApi, UnauthorizedLabError } from "@/lib/api-client";
import { MAX_LAB_DOCS, readBoundedJson, requireLabAuth } from "@/lib/route-guard";

const MAX_EXPAND_LENGTH = 64;
const MAX_EXPANSIONS = 256;

export async function GET(req: NextRequest) {
  const authError = await requireLabAuth();
  if (authError) return authError;

  try {
    const { searchParams } = new URL(req.url);
    const expand = searchParams.get("expand")?.trim();

    if (!expand) {
      return NextResponse.json({ error: "Missing expand parameter" }, { status: 400 });
    }
    if (expand.length > MAX_EXPAND_LENGTH) {
      return NextResponse.json(
        { error: `expand parameter must be at most ${MAX_EXPAND_LENGTH} characters` },
        { status: 400 },
      );
    }

    const normData = await callFidelApi("/normalize", {
      method: "POST",
      body: { text: expand, lang: "am" },
    });
    const normalized = normData.normalized;

    const stemData = await callFidelApi("/stem", {
      method: "POST",
      body: { word: normalized, lang: "am" },
    });
    const baseStem = stemData.stem;

    const prefixes = ["የ", "በ", "ለ", "ከ", "ስለ", "እነ", "የሚ", "የማይ"];
    const suffixes = [
      "ች",
      "ዎች",
      "ኦች",
      "ው",
      "ኡ",
      "ዋ",
      "ኝ",
      "ነት",
      "አችን",
      "አቸው",
      "አችሁ",
      "ዎችን",
      "ዎቹን",
      "ውን",
      "ኡን",
      "ዋን",
    ];

    const candidates = new Set<string>([expand, normalized, baseStem]);
    const alternateBases: string[] = [expand, normalized, baseStem];

    // Spelling alternatives for ሀ homophones (capped to prevent combinatorial explosion)
    const chars = Array.from(expand);
    for (let i = 0; i < chars.length && alternateBases.length < 16; i++) {
      const c = chars[i];
      if (["ሀ", "ሐ", "ሃ", "ኃ", "ኀ"].includes(c)) {
        for (const h of ["ሀ", "ሐ", "ሃ", "ኃ", "ኀ"]) {
          if (alternateBases.length >= 16) break;
          const copy = [...chars];
          copy[i] = h;
          alternateBases.push(copy.join(""));
        }
      }
    }

    outer: for (const w of alternateBases) {
      candidates.add(w);
      if (candidates.size >= MAX_EXPANSIONS) break;
      for (const p of prefixes) {
        candidates.add(p + w);
        if (candidates.size >= MAX_EXPANSIONS) break outer;
      }
      for (const s of suffixes) {
        candidates.add(w + s);
        if (candidates.size >= MAX_EXPANSIONS) break outer;
      }
      for (const p of prefixes) {
        for (const s of suffixes) {
          candidates.add(p + w + s);
          if (candidates.size >= MAX_EXPANSIONS) break outer;
        }
      }
    }

    return NextResponse.json({
      stem: baseStem,
      expansions: Array.from(candidates).slice(0, MAX_EXPANSIONS),
    });
  } catch (error) {
    if (error instanceof UnauthorizedLabError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An error occurred" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const authError = await requireLabAuth();
  if (authError) return authError;

  const { data: body, errorResponse } = await readBoundedJson<{
    query?: unknown;
    documents?: unknown;
  }>(req);
  if (errorResponse) return errorResponse;

  try {
    const query = body?.query;
    const documents = body?.documents as Array<{ id: string; content: string }> | undefined;

    if (typeof query !== "string" || !Array.isArray(documents)) {
      return NextResponse.json(
        { error: "Missing or invalid query or documents list" },
        { status: 400 },
      );
    }
    if (documents.length > MAX_LAB_DOCS) {
      return NextResponse.json(
        { error: `Maximum ${MAX_LAB_DOCS} documents allowed per request` },
        { status: 400 },
      );
    }

    const docsIndexData = await callFidelApi("/index-documents", {
      method: "POST",
      body: { docs: documents, lang: "am" },
    });
    const queryIndexData = await callFidelApi("/index-query", {
      method: "POST",
      body: { query, lang: "am" },
    });
    const queryWeightsData = await callFidelApi("/weigh-terms", {
      method: "POST",
      body: { index: queryIndexData.index, type: "query" },
    });
    const docsWeightsData = await callFidelApi("/weigh-terms", {
      method: "POST",
      body: { index: docsIndexData.index, type: "doc" },
    });

    const queryWeights = (queryWeightsData.weights || {}) as Record<string, number>;
    // weighTerms(index, "doc") returns Record<term, Array<Record<docId, number>>>
    const docWeightsByTerm = (docsWeightsData.weights || {}) as Record<
      string,
      Array<Record<string, number>>
    >;

    const docTermWeights = new Map<string, Record<string, number>>();
    for (const [term, postings] of Object.entries(docWeightsByTerm)) {
      if (!Array.isArray(postings)) continue;
      for (const posting of postings) {
        for (const [docId, weight] of Object.entries(posting)) {
          let map = docTermWeights.get(docId);
          if (!map) {
            map = {};
            docTermWeights.set(docId, map);
          }
          map[term] = weight;
        }
      }
    }

    const scoredDocs = documents.map((doc) => {
      const docTermMap = docTermWeights.get(doc.id) || {};
      let score = 0;
      const matchedStems: string[] = [];

      for (const term of Object.keys(queryWeights)) {
        if (docTermMap[term]) {
          score += queryWeights[term] * docTermMap[term];
          matchedStems.push(term);
        }
      }

      return {
        id: doc.id,
        content: doc.content,
        score,
        matchedStems,
      };
    });

    const ranked = scoredDocs.sort((a, b) => b.score - a.score);

    return NextResponse.json({
      query,
      queryStems: Object.keys(queryWeights),
      results: ranked,
      rawIndex: docsIndexData.index,
      rawWeights: docsWeightsData.weights,
    });
  } catch (error) {
    if (error instanceof UnauthorizedLabError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "An error occurred" },
      { status: 500 },
    );
  }
}
