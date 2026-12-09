import type { DocIndexData, QueryIndexData } from "./indexer.js";

export type DocWeightedTerms = Record<string, Array<Record<string, number>>>;
export type QueryWeightedTerms = Record<string, number>;

/**
 * Calculates smoothed TF-IDF weights for a document or query index.
 *
 * - Document IDF: `ln((N + 1) / (df + 1)) + 1` (smoothed so terms in all documents stay non-zero).
 * - Term Frequency (TF): `freq / corpus_word_count`, where `corpus_word_count` is the raw
 *   whitespace-split token count of the original text before stopword removal.
 */
export function weighTerms(index: DocIndexData, type: "doc"): DocWeightedTerms;
export function weighTerms(index: QueryIndexData, type: "query"): QueryWeightedTerms;
export function weighTerms(
  index: DocIndexData | QueryIndexData,
  type: "doc" | "query",
): DocWeightedTerms | QueryWeightedTerms;
export function weighTerms(
  index: DocIndexData | QueryIndexData,
  type: "doc" | "query",
): DocWeightedTerms | QueryWeightedTerms {
  if (type === "doc") {
    const dataset = index as DocIndexData;
    const weightedTerms: DocWeightedTerms = {};

    if (!dataset.corpus_size || dataset.corpus_size <= 0) {
      return weightedTerms;
    }

    for (const word of Object.keys(dataset.words || {})) {
      const postings = dataset.words[word];
      if (!postings || postings.length === 0) continue;

      const idf = Math.log((dataset.corpus_size + 1) / (postings.length + 1)) + 1;
      const entries: Array<Record<string, number>> = [];

      for (const filePathObj of postings) {
        const file = Object.keys(filePathObj)[0];
        const freq = Object.values(filePathObj)[0];
        const wordCount = dataset.corpus_word_count[file] || 0;

        const tf = wordCount > 0 ? freq / wordCount : 0;
        entries.push({ [file]: idf * tf });
      }

      weightedTerms[word] = entries;
    }

    return weightedTerms;
  }

  const dataset = index as QueryIndexData;
  const weightedTerms: QueryWeightedTerms = {};
  const idf = 1;
  const wordCount = dataset.corpus_word_count || 0;

  for (const word of Object.keys(dataset.words || {})) {
    const freq = dataset.words[word];
    const tf = wordCount > 0 ? freq / wordCount : 0;
    weightedTerms[word] = idf * tf;
  }

  return weightedTerms;
}

// Backwards-compat Node.js wrapper
export async function weigh_terms(
  indexFilePath: string,
  outputWeightedTermsPath: string,
  typeOfIndex: "doc" | "query",
): Promise<void> {
  const fs = await import("fs");
  const weightedTermsPath = outputWeightedTermsPath + `/${typeOfIndex}WeightedTermsFile.json`;

  // read index file
  try {
    const jsonString = fs.readFileSync(indexFilePath, "utf8");
    try {
      const dataset = JSON.parse(jsonString);
      const result = weighTerms(dataset, typeOfIndex);

      // output to file
      const outJsonString = JSON.stringify(result, null, 2);

      try {
        fs.writeFileSync(weightedTermsPath, outJsonString);
        console.log(`Indexed terms successfully weighted`);
      } catch (error) {
        console.log("Weighted terms creation failed", error);
      }
    } catch (err) {
      console.log("Error parsing JSON string:", err);
    }
  } catch (error) {
    console.log(`Error reading Index file ${indexFilePath} from disk:`, error);
  }
}

export default weigh_terms;
