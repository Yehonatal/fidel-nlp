import lexAnalyze from "./lexical_analyzer.js";
import normalize from "./normalizer.js";
import stem from "./stemmer.js";
import rmvStopwrd from "./stopword_remover.js";
import type { LanguagePack } from "./types.js";

// Pure interfaces — no fs
export interface DocIndexData {
  corpus_size: number;
  corpus_word_count: Record<string, number>;
  words: Record<string, Array<Record<string, number>>>;
}

export interface QueryIndexData {
  corpus_size: number;
  corpus_word_count: number;
  words: Record<string, number>;
}

/**
 * Builds an inverted term-frequency index for a document corpus.
 * `corpus_word_count[docId]` records the raw whitespace-split token count before stopword
 * removal and stemming, which `weighTerms` uses as the TF denominator (`freq / corpus_word_count`).
 */
export function indexDocuments(
  docs: Array<{ id: string; content: string }>,
  pack: LanguagePack,
): DocIndexData {
  const indexData: DocIndexData = {
    corpus_size: docs.length,
    corpus_word_count: {},
    words: {},
  };

  // O(1) accumulation per (word, docId) before serializing to DocIndexData
  const postingMaps = new Map<string, Map<string, number>>();

  for (const doc of docs) {
    const tokens = doc.content.trim() ? doc.content.trim().split(/\s+/) : [];
    indexData.corpus_word_count[doc.id] = tokens.length;

    // Preprocess: normalize homophones/labialization -> lexAnalyze -> removeStopwords -> stem
    const normalized = normalize(doc.content, pack);
    const unStemmedWords = rmvStopwrd(lexAnalyze(normalized, pack), pack)
      .split(/\s+/)
      .filter(Boolean);
    const stemmedWords = unStemmedWords.map((word) => stem(word, pack));
    const result = stemmedWords.filter((e) => e && e.length > 1);

    for (const word of result) {
      let docFreqs = postingMaps.get(word);
      if (!docFreqs) {
        docFreqs = new Map<string, number>();
        postingMaps.set(word, docFreqs);
      }
      docFreqs.set(doc.id, (docFreqs.get(doc.id) ?? 0) + 1);
    }
  }

  for (const [word, docFreqs] of postingMaps.entries()) {
    indexData.words[word] = Array.from(docFreqs.entries()).map(([docId, count]) => ({
      [docId]: count,
    }));
  }

  return indexData;
}

/**
 * Preprocesses and indexes a single search query string.
 * `corpus_word_count` records the raw whitespace-split token count before stopword removal.
 */
export function indexQuery(query: string, pack: LanguagePack): QueryIndexData {
  if (!query) {
    return { corpus_size: 0, corpus_word_count: 0, words: {} };
  }
  const tokens = query.trim() ? query.trim().split(/\s+/) : [];
  const indexData: QueryIndexData = {
    corpus_size: 1,
    corpus_word_count: tokens.length,
    words: {},
  };

  // Preprocess: normalize -> lexAnalyze -> removeStopwords -> stem
  const normalized = normalize(query, pack);
  const unStemmedWords = rmvStopwrd(lexAnalyze(normalized, pack), pack)
    .split(/\s+/)
    .filter(Boolean);
  const stemmedWords = unStemmedWords.map((word) => stem(word, pack));
  const result = stemmedWords.filter((e) => e && e.length > 1);

  for (const word of result) {
    indexData.words[word] = (indexData.words[word] ?? 0) + 1;
  }

  return indexData;
}

// Backwards-compat Node.js wrapper — fs lives here only
export async function indexTerms(
  corpus: string[],
  outputIndexFilePath: string,
  type: "doc" | "query",
  pack: LanguagePack,
): Promise<void> {
  const fs = await import("fs");
  if (type === "doc") {
    const docs = corpus.map((filePath) => {
      try {
        const content = fs.readFileSync(filePath, "utf8");
        return { id: filePath, content };
      } catch (error) {
        console.log(`Error reading ${filePath} file from disk:`, error);
        return { id: filePath, content: "" };
      }
    });
    const result = indexDocuments(docs, pack);
    try {
      fs.writeFileSync(outputIndexFilePath + "/docIndexFile.json", JSON.stringify(result, null, 2));
      docs.forEach((doc) => {
        console.log(`Contents of ${doc.id} successfully added to index`);
      });
    } catch (error) {
      console.log("Index creation failed", error);
    }
  } else {
    try {
      const queryText = Array.isArray(corpus) ? corpus.join(" ") : String(corpus);
      const result = indexQuery(queryText, pack);
      fs.writeFileSync(
        outputIndexFilePath + "/queryIndexFile.json",
        JSON.stringify(result, null, 2),
      );
      console.log(`Contents of Query successfully added to index`);
    } catch (error) {
      console.log("Index creation failed", error);
    }
  }
}

export default indexTerms;
