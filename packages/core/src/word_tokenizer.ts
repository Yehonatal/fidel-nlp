import { getScriptCharClass } from "./script_ranges.js";
import type { LanguagePack } from "./types.js";

const DEFAULT_BOUNDARIES = ["።", "?", "!", "."];
const DEFAULT_PUNCTUATION = ["፣", "፤", "፥", "፦", ",", "(", ")", '"', "'", ";", ":"];

interface CachedWordTokenizer {
  sortedExceptionKeys: string[];
  splitRegex: RegExp;
  initialismRegex: RegExp;
  protectsDot: boolean;
}

const wordTokenizerCache = new WeakMap<LanguagePack, CachedWordTokenizer>();

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getCachedWordTokenizer(pack: LanguagePack): CachedWordTokenizer {
  let cached = wordTokenizerCache.get(pack);
  if (!cached) {
    const exceptions = pack.tokenization?.exceptions || {};
    const sortedExceptionKeys = Object.keys(exceptions)
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);

    const boundaries = pack.tokenization?.sentence_boundaries ?? DEFAULT_BOUNDARIES;
    const punctuation = pack.tokenization?.punctuation ?? DEFAULT_PUNCTUATION;
    const splitOnSpaces = pack.tokenization?.split_on_spaces ?? true;

    const delims = new Set<string>(["፡", ...boundaries, ...punctuation]);
    const escapedChars = Array.from(delims).filter(Boolean).map(escapeRegExp).join("");

    const spaceClass = splitOnSpaces ? "\\s" : "";
    const pattern = `[${spaceClass}${escapedChars}]+`;

    const scriptClass = getScriptCharClass(pack);
    const initialismRegex = new RegExp(
      `(^|\\s)([${scriptClass}](?:\\.[${scriptClass}])+\\.?)(?=\\s|[።?!]|$)`,
      "gu",
    );

    cached = {
      sortedExceptionKeys,
      splitRegex: new RegExp(pattern, "g"),
      initialismRegex,
      protectsDot: delims.has("."),
    };
    wordTokenizerCache.set(pack, cached);
  }
  return cached;
}

/**
 * Tokenizes Ethiopic/Amharic text into words, preserving configured abbreviations
 * (e.g., `ት/ቤት`, `ወ/ሮ`, `ዓ.ም.`), Ethiopic initialisms, and decimal numbers,
 * while splitting on spaces, hulet neteb (`፡`), and punctuation.
 *
 * @param text The input string to tokenize.
 * @param pack The language pack containing tokenization configuration.
 * @returns An array of word tokens.
 */
export function wordTokenize(text: string, pack: LanguagePack): string[] {
  if (!text) {
    return [];
  }

  const { sortedExceptionKeys, splitRegex, initialismRegex, protectsDot } =
    getCachedWordTokenizer(pack);
  const placeholders: string[] = [];
  let prepared = text;

  const stash = (value: string): string => {
    const idx = placeholders.length;
    placeholders.push(value);
    return `\uE100${idx}\uE101`;
  };

  // 1. Protect known abbreviations longest-first
  for (const abbr of sortedExceptionKeys) {
    if (prepared.includes(abbr)) {
      prepared = prepared.replaceAll(abbr, stash(abbr));
    }
  }

  // 2. Protect single-letter script initialisms (e.g. አ.አ.) and decimals (3.14)
  if (protectsDot) {
    initialismRegex.lastIndex = 0;
    prepared = prepared.replace(
      initialismRegex,
      (_m, lead: string, abbr: string) => `${lead}${stash(abbr)}`,
    );
    prepared = prepared.replace(/\d+\.\d+/g, (num) => stash(num));
  }

  // 3. Split on whitespace + punctuation delimiters and restore protected tokens
  splitRegex.lastIndex = 0;
  return prepared
    .split(splitRegex)
    .map((tok) =>
      tok.replace(/\uE100(\d+)\uE101/g, (_m, idxStr: string) => placeholders[Number(idxStr)] ?? ""),
    )
    .map((tok) => tok.trim())
    .filter((tok) => tok.length > 0);
}

export default wordTokenize;
