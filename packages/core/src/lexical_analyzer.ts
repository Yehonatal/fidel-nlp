// Separates words, expands abbreviations, removes numbers, breaks up hyphenated words, and removes punctuation
import type { LanguagePack } from "./types.js";

const sortedExceptionEntriesCache = new WeakMap<LanguagePack, Array<[string, string]>>();

function getSortedExceptionEntries(pack: LanguagePack): Array<[string, string]> {
  let cached = sortedExceptionEntriesCache.get(pack);
  if (!cached) {
    const exceptions = pack.tokenization?.exceptions || {};
    cached = Object.entries(exceptions)
      .sort(([a], [b]) => b.length - a.length)
      .map(([key, val]) => [key, val.join(" ")]);
    sortedExceptionEntriesCache.set(pack, cached);
  }
  return cached;
}

/**
 * Separates words, expands abbreviations, removes numbers, breaks up hyphenated words, and removes punctuation
 * @param corpus : Amharic text
 * @param pack : language pack configuration
 * @returns : Lexically analyzed Amharic text
 */
export function lexAnalyze(corpus: string, pack: LanguagePack): string {
  if (!corpus) {
    return "";
  }

  let result = corpus;

  // Expand exceptions (abbreviations) longest-first so shorter forms do not corrupt longer ones
  for (const [key, expansion] of getSortedExceptionEntries(pack)) {
    if (result.includes(key)) {
      result = result.replaceAll(key, expansion);
    }
  }

  result = result
    .replace(/[.?"',/#!$%^&*;:፡፣፤።፦፨{}=\-_`~()]/g, " ")
    .replace(/[.፩፪፫፬፭፮፯፰፱፲፳፴፵፶፷፸፹፺፻፼0-9]/g, " ")
    .replace(/\s{2,}/g, " ");

  return result;
}

export default lexAnalyze;
