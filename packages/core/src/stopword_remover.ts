// Removes stop words
import type { LanguagePack } from "./types.js";

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const stopwordRegexCache = new WeakMap<LanguagePack, RegExp | null>();

function getStopwordRegex(pack: LanguagePack): RegExp | null {
  if (stopwordRegexCache.has(pack)) {
    return stopwordRegexCache.get(pack) ?? null;
  }

  const stopwords = Array.from(new Set((pack.stopwords || []).filter(Boolean))).sort(
    (a, b) => b.length - a.length,
  );

  if (stopwords.length === 0) {
    stopwordRegexCache.set(pack, null);
    return null;
  }

  const alternation = stopwords.map(escapeRegExp).join("|");
  // Group 1: Leading boundary (non-Ge'ez char or start of string)
  // Group 2: Optional prefix (standard prepositions)
  // Group 3: Optional suffix (standard markers)
  // Followed by lookahead for trailing boundary (non-Ge'ez char or end of string)
  const regex = new RegExp(
    `(^|[^\\u1200-\\u137F])(የ|በ|ከ|ለ|ስለ|የሚ|የማ)?(?:${alternation})(ም|ን)?(?=[^\\u1200-\\u137F]|$)`,
    "g",
  );
  stopwordRegexCache.set(pack, regex);
  return regex;
}

/**
 * Removes commonly occuring words that have no contribution to the semantics of the corpus.
 * @param corpus : Amharic text
 * @param pack : language pack configuration
 * @returns : the corpus without stopwords listed on {@link LanguagePack.stopwords}
 *
 * @example {remove stopwords}
 * removeStopwords("ይህ ሞባይል እና ኮምፒዩተር", amPack) // returns "ሞባይል ኮምፒዩተር"
 */
export function removeStopwords(corpus: string, pack: LanguagePack): string {
  if (!corpus) return "";

  const regex = getStopwordRegex(pack);
  if (!regex) return corpus;

  regex.lastIndex = 0;
  return corpus.replace(regex, (_match, p1: string, p2?: string, p3?: string) => {
    // Keep boundary, prefix, and suffix, remove the stopword itself
    return `${p1}${p2 || ""}${p3 || ""}`;
  });
}

export default removeStopwords;
