import { getScriptCharClass } from "./script_ranges.js";
import type { LanguagePack } from "./types.js";

const SENTENCE_DOT_PLACEHOLDER = "\uE000";
const sortedExceptionKeysCache = new WeakMap<LanguagePack, string[]>();
const initialismRegexCache = new WeakMap<LanguagePack, RegExp>();

function getInitialismRegex(pack: LanguagePack): RegExp {
  let cached = initialismRegexCache.get(pack);
  if (!cached) {
    const scriptClass = getScriptCharClass(pack);
    cached = new RegExp(
      `(^|\\s)([${scriptClass}](?:\\.[${scriptClass}])+\\.?)(?=\\s|[።?!]|$)`,
      "gu",
    );
    initialismRegexCache.set(pack, cached);
  }
  return cached;
}

function getSortedExceptionKeys(pack: LanguagePack): string[] {
  let cached = sortedExceptionKeysCache.get(pack);
  if (!cached) {
    const exceptions = pack.tokenization?.exceptions || {};
    cached = Object.keys(exceptions)
      .filter((k) => k.includes("."))
      .sort((a, b) => b.length - a.length);
    sortedExceptionKeysCache.set(pack, cached);
  }
  return cached;
}

/**
 * Tokenizes Amharic text into sentences using configured sentence boundaries.
 * Preserves dots inside decimal numbers and known abbreviations.
 *
 * @param text The input string to split into sentences.
 * @param pack The language pack containing tokenization configuration.
 * @returns An array of sentence strings.
 */
export function sentenceTokenize(text: string, pack: LanguagePack): string[] {
  if (!text) {
    return [];
  }

  const boundaries = pack.tokenization?.sentence_boundaries || ["።", "?", "!", "."];
  if (boundaries.length === 0) {
    return [text];
  }

  let prepared = text;
  const protectsDot = boundaries.includes(".");
  if (protectsDot) {
    for (const abbr of getSortedExceptionKeys(pack)) {
      if (prepared.includes(abbr)) {
        prepared = prepared.replaceAll(abbr, abbr.replaceAll(".", SENTENCE_DOT_PLACEHOLDER));
      }
    }
    const initialismRegex = getInitialismRegex(pack);
    initialismRegex.lastIndex = 0;
    prepared = prepared.replace(
      initialismRegex,
      (_m, lead: string, abbr: string) =>
        `${lead}${abbr.replaceAll(".", SENTENCE_DOT_PLACEHOLDER)}`,
    );
    prepared = prepared.replace(/(\d)\.(\d)/g, `$1${SENTENCE_DOT_PLACEHOLDER}$2`);
  }

  // Escape boundaries for Regex character class
  const escaped = boundaries.map((b) => b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("");
  const regex = new RegExp(`[${escaped}]+`, "g");

  // Split on boundaries, restore protected dots, trim whitespace, filter out empty sentences
  return prepared
    .split(regex)
    .map((s) => (protectsDot ? s.replaceAll(SENTENCE_DOT_PLACEHOLDER, ".") : s).trim())
    .filter((s) => s.length > 0);
}

export default sentenceTokenize;
