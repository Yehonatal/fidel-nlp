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
      `(^|\\s)([${scriptClass}](?:\\.[${scriptClass}])+\\.?)(?=\\s|[።፧፨?!]|$)`,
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

function isTokenLetter(cp: number): boolean {
  if (cp >= 0x1200 && cp <= 0x135f) return true;
  if (cp >= 0x1380 && cp <= 0x139f) return true;
  if (cp >= 0x2d80 && cp <= 0x2ddf) return true;
  if (cp >= 0xab00 && cp <= 0xab2f) return true;
  if ((cp >= 0x30 && cp <= 0x39) || (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a)) {
    return true;
  }
  return false;
}

function replaceAtTokenBoundaries(text: string, key: string, replacement: string): string {
  let pos = 0;
  let idx = text.indexOf(key, pos);
  if (idx === -1) return text;

  const hasSep = key.includes("/") || key.includes(".");
  let out = "";
  while (idx !== -1) {
    const prevChar = idx > 0 ? text[idx - 1] : "";
    const prevOk =
      idx === 0 ||
      !isTokenLetter(text.codePointAt(idx - 1) ?? 0) ||
      (hasSep &&
        (prevChar === "የ" || prevChar === "በ" || prevChar === "ከ" || prevChar === "ለ") &&
        (idx - 1 === 0 || !isTokenLetter(text.codePointAt(idx - 2) ?? 0)));
    const endIdx = idx + key.length;
    const nextOk = endIdx >= text.length || !isTokenLetter(text.codePointAt(endIdx) ?? 0);

    if (prevOk && nextOk) {
      out += text.slice(pos, idx) + replacement;
      pos = endIdx;
    } else {
      out += text.slice(pos, idx + 1);
      pos = idx + 1;
    }
    idx = text.indexOf(key, pos);
  }
  out += text.slice(pos);
  return out;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
}

/**
 * Tokenizes Amharic text into sentences using configured sentence boundaries.
 * Preserves dots inside decimal numbers and known abbreviations, and supports
 * multi-character boundaries (e.g. `፡፡`) without splitting on single `፡`.
 *
 * @param text The input string to split into sentences.
 * @param pack The language pack containing tokenization configuration.
 * @returns An array of sentence strings.
 */
export function sentenceTokenize(text: string, pack: LanguagePack): string[] {
  if (!text) {
    return [];
  }

  const rawBoundaries = pack.tokenization?.sentence_boundaries || [
    "።",
    "፧",
    "፨",
    "፡፡",
    "?",
    "!",
    ".",
  ];
  const boundaries = rawBoundaries.filter((b) => b.length > 0);
  if (boundaries.length === 0) {
    return [text];
  }

  let prepared = text;
  const protectsDot = boundaries.includes(".");
  if (protectsDot) {
    for (const abbr of getSortedExceptionKeys(pack)) {
      if (prepared.includes(abbr)) {
        prepared = replaceAtTokenBoundaries(
          prepared,
          abbr,
          abbr.replaceAll(".", SENTENCE_DOT_PLACEHOLDER),
        );
      }
    }
    const initialismRegex = getInitialismRegex(pack);
    initialismRegex.lastIndex = 0;
    prepared = prepared.replace(
      initialismRegex,
      (_m, lead: string, abbr: string) =>
        `${lead}${abbr.replaceAll(".", SENTENCE_DOT_PLACEHOLDER)}`,
    );
    // Use lookbehind/lookahead so consecutive dots in versions like "1.2.3" are all protected
    prepared = prepared.replace(/(?<=\d)\.(?=\d)/g, SENTENCE_DOT_PLACEHOLDER);
  }

  const multiChar = boundaries.filter((b) => b.length > 1).sort((a, b) => b.length - a.length);
  const singleChar = boundaries.filter((b) => b.length === 1);
  const parts: string[] = [];
  if (multiChar.length > 0) {
    parts.push(...multiChar.map(escapeRegExp));
  }
  if (singleChar.length > 0) {
    parts.push(`[${singleChar.map(escapeRegExp).join("")}]`);
  }
  const regex = new RegExp(`(?:${parts.join("|")})+`, "g");

  // Split on boundaries, restore protected dots, trim whitespace, filter out empty sentences
  return prepared
    .split(regex)
    .map((s) => (protectsDot ? s.replaceAll(SENTENCE_DOT_PLACEHOLDER, ".") : s).trim())
    .filter((s) => s.length > 0);
}

export default sentenceTokenize;
