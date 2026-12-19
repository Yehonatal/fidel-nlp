import { getScriptCharClass } from "./script_ranges.js";
import type { LanguagePack } from "./types.js";

const DEFAULT_BOUNDARIES = ["።", "፧", "፨", "፡፡", "?", "!", "."];
const DEFAULT_PUNCTUATION = ["፣", "፤", "፥", "፦", "«", "»", ",", "(", ")", '"', "'", ";", ":"];

interface CachedWordTokenizer {
  sortedExceptionKeys: string[];
  splitRegex: RegExp;
  initialismRegex: RegExp;
  protectsDot: boolean;
}

const wordTokenizerCache = new WeakMap<LanguagePack, CachedWordTokenizer>();

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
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

function replaceAtTokenBoundaries(
  text: string,
  key: string,
  makeReplacement: (match: string) => string,
): string {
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
      out += text.slice(pos, idx) + makeReplacement(key);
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

    const allDelims = Array.from(
      new Set<string>(["፡", ...boundaries, ...punctuation, "፧", "፨", "«", "»"]),
    ).filter(Boolean);
    const multiDelims = allDelims.filter((d) => d.length > 1).sort((a, b) => b.length - a.length);
    const singleDelims = allDelims.filter((d) => d.length === 1);

    const spaceClass = splitOnSpaces ? "\\s" : "";
    const charClass = `[${spaceClass}${singleDelims.map(escapeRegExp).join("")}]`;
    const parts: string[] = [];
    if (multiDelims.length > 0) {
      parts.push(...multiDelims.map(escapeRegExp));
    }
    parts.push(charClass);
    const pattern = `(?:${parts.join("|")})+`;

    const scriptClass = getScriptCharClass(pack);
    const initialismRegex = new RegExp(
      `(^|\\s)([${scriptClass}](?:\\.[${scriptClass}])+\\.?)(?=\\s|[።፧፨?!]|$)`,
      "gu",
    );

    cached = {
      sortedExceptionKeys,
      splitRegex: new RegExp(pattern, "g"),
      initialismRegex,
      protectsDot: allDelims.includes("."),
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

  // 1. Protect known abbreviations longest-first at token boundaries
  for (const abbr of sortedExceptionKeys) {
    if (prepared.includes(abbr)) {
      prepared = replaceAtTokenBoundaries(prepared, abbr, (m) => stash(m));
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
