// Removes stop words
import { getScriptCharClass } from "./script_ranges.js";
import type { LanguagePack } from "./types.js";

const DEFAULT_STOPWORD_PREFIXES = ["የ", "በ", "ከ", "ለ", "ስለ", "የሚ", "የማ"];
const DEFAULT_STOPWORD_SUFFIXES = ["ም", "ን"];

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

  const prefixes = (pack.stopword_affixes?.prefixes ?? DEFAULT_STOPWORD_PREFIXES)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const suffixes = (pack.stopword_affixes?.suffixes ?? DEFAULT_STOPWORD_SUFFIXES)
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  const alternation = stopwords.map(escapeRegExp).join("|");
  const prefixGroup = prefixes.length > 0 ? `(${prefixes.map(escapeRegExp).join("|")})?` : "()";
  const suffixGroup = suffixes.length > 0 ? `(${suffixes.map(escapeRegExp).join("|")})?` : "()";

  // Group 1: Leading boundary (non-script char or start of string)
  // Group 2: Optional prefix (configurable, defaults to standard Amharic prepositions)
  // Group 3: Optional suffix (configurable, defaults to standard Amharic markers)
  // Followed by lookahead for trailing boundary (non-script char or end of string)
  const scriptClass = getScriptCharClass(pack);
  const regex = new RegExp(
    `(^|[^${scriptClass}])${prefixGroup}(?:${alternation})${suffixGroup}(?=[^${scriptClass}]|$)`,
    "gu",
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
