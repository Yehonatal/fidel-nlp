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

  // Expand exceptions (abbreviations) longest-first at token boundaries
  for (const [key, expansion] of getSortedExceptionEntries(pack)) {
    if (result.includes(key)) {
      result = replaceAtTokenBoundaries(result, key, expansion);
    }
  }

  result = result
    .replace(/[.?"',/#!$%^&*;:«»፡፣፤።፥፦፧፨{}=\-_`~()]/g, " ")
    .replace(/[.፩፪፫፬፭፮፯፰፱፲፳፴፵፶፷፸፹፺፻፼0-9]/g, " ")
    .replace(/\s{2,}/g, " ");

  return result;
}

export default lexAnalyze;
