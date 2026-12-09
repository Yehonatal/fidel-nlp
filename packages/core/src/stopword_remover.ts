// Removes stop words
import { normalize } from "./normalizer.js";
import { getScriptCharClass } from "./script_ranges.js";
import type { LanguagePack } from "./types.js";

const DEFAULT_STOPWORD_PREFIXES = ["የ", "በ", "ከ", "ለ", "ስለ", "የሚ", "የማ"];
const DEFAULT_STOPWORD_SUFFIXES = ["ም", "ን"];

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface CachedStopwordMatcher {
  tokenScanRegex: RegExp;
  stopwordMatchRegex: RegExp;
}

const stopwordMatcherCache = new WeakMap<LanguagePack, CachedStopwordMatcher | null>();

function getStopwordMatcher(pack: LanguagePack): CachedStopwordMatcher | null {
  if (stopwordMatcherCache.has(pack)) {
    return stopwordMatcherCache.get(pack) ?? null;
  }

  const normalizedStopwords = Array.from(
    new Set(
      (pack.stopwords || [])
        .filter(Boolean)
        .map((w) => normalize(w, pack))
        .filter(Boolean),
    ),
  ).sort((a, b) => b.length - a.length);

  if (normalizedStopwords.length === 0) {
    stopwordMatcherCache.set(pack, null);
    return null;
  }

  const prefixes = Array.from(
    new Set(
      (pack.stopword_affixes?.prefixes ?? DEFAULT_STOPWORD_PREFIXES)
        .filter(Boolean)
        .map((p) => normalize(p, pack))
        .filter(Boolean),
    ),
  ).sort((a, b) => b.length - a.length);

  const suffixes = Array.from(
    new Set(
      (pack.stopword_affixes?.suffixes ?? DEFAULT_STOPWORD_SUFFIXES)
        .filter(Boolean)
        .map((s) => normalize(s, pack))
        .filter(Boolean),
    ),
  ).sort((a, b) => b.length - a.length);

  const alternation = normalizedStopwords.map(escapeRegExp).join("|");
  const prefixGroup = prefixes.length > 0 ? `(?:${prefixes.map(escapeRegExp).join("|")})?` : "";
  const suffixGroup = suffixes.length > 0 ? `(?:${suffixes.map(escapeRegExp).join("|")})?` : "";

  const scriptClass = getScriptCharClass(pack);
  const matcher: CachedStopwordMatcher = {
    tokenScanRegex: new RegExp(`[${scriptClass}]+`, "gu"),
    stopwordMatchRegex: new RegExp(`^${prefixGroup}(?:${alternation})${suffixGroup}$`, "u"),
  };
  stopwordMatcherCache.set(pack, matcher);
  return matcher;
}

/**
 * Removes commonly occurring function stopwords (including optional affixes) from the corpus.
 * Normalizes stopwords and candidate tokens at match time so `removeStopwords` and
 * `Pipeline.process` agree, and drops the entire matched token without leaving orphaned affixes.
 *
 * @param corpus : Amharic text
 * @param pack : language pack configuration
 * @returns : the corpus without stopwords listed on {@link LanguagePack.stopwords}
 */
export function removeStopwords(corpus: string, pack: LanguagePack): string {
  if (!corpus) return "";

  const matcher = getStopwordMatcher(pack);
  if (!matcher) return corpus;

  matcher.tokenScanRegex.lastIndex = 0;
  return corpus.replace(matcher.tokenScanRegex, (token) => {
    const normToken = normalize(token, pack);
    if (matcher.stopwordMatchRegex.test(normToken)) {
      return "";
    }
    return token;
  });
}

export default removeStopwords;
