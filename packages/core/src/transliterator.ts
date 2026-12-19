// JavaScript implementations of Amharic to ASCII transliterator
import type { LanguagePack, TransliterateOptions, UnmappedBehavior } from "./types.js";

interface ReverseLookup {
  table: Record<string, string>;
  maxKeyLen: number;
}

// Cache for reverse maps to ensure O(1) lookups instead of O(n) linear scans
const reverseMapCache = new WeakMap<Record<string, string>, ReverseLookup>();

function getReverseLookup(
  map: Record<string, string>,
  charMap?: Record<string, string>,
): ReverseLookup {
  let cached = reverseMapCache.get(map);
  if (!cached) {
    const table: Record<string, string> = {};
    let maxKeyLen = 1;

    // First pass: prefer canonical Ethiopic keys (those not mapped away by normalization.char_map)
    for (const [key, value] of Object.entries(map)) {
      if (!value) continue;
      if (charMap && key in charMap) continue;
      if (table[value] === undefined) {
        table[value] = key;
        if (value.length > maxKeyLen) maxKeyLen = value.length;
      }
    }

    // Second pass: fill any remaining values from non-canonical keys
    for (const [key, value] of Object.entries(map)) {
      if (!value) continue;
      if (table[value] === undefined) {
        table[value] = key;
        if (value.length > maxKeyLen) maxKeyLen = value.length;
      }
    }

    cached = { table, maxKeyLen };
    reverseMapCache.set(map, cached);
  }
  return cached;
}

function isPreservedChar(char: string): boolean {
  return (
    /\s/.test(char) ||
    /[0-9]/.test(char) ||
    char === "።" ||
    char === "፣" ||
    char === "፤" ||
    char === "፦" ||
    char === "፡" ||
    char === "?" ||
    char === "." ||
    char === "," ||
    char === "!" ||
    char === ":" ||
    char === ";"
  );
}

function transliterateToLatin(
  word: string,
  lookupMap: Record<string, string>,
  onUnmapped: UnmappedBehavior = "passthrough",
): string {
  let transWord = "";
  for (const letter of word) {
    if (lookupMap[letter] !== undefined) {
      transWord += lookupMap[letter];
    } else if (isPreservedChar(letter)) {
      transWord += letter;
    } else if (onUnmapped === "passthrough") {
      transWord += letter;
    } else if (onUnmapped === "error") {
      throw new Error(`Unmapped character during transliteration: '${letter}'`);
    }
  }
  return transWord;
}

function transliterateFromLatin(
  word: string,
  lookupMap: Record<string, string>,
  charMap?: Record<string, string>,
  onUnmapped: UnmappedBehavior = "passthrough",
): string {
  const { table, maxKeyLen } = getReverseLookup(lookupMap, charMap);
  let transWord = "";
  let i = 0;

  while (i < word.length) {
    const ch = word[i];
    if (isPreservedChar(ch)) {
      transWord += ch;
      i += 1;
      continue;
    }

    let matched = false;
    const maxLen = Math.min(maxKeyLen, word.length - i);
    for (let len = maxLen; len >= 1; len--) {
      const slice = word.slice(i, i + len);
      const found = table[slice];
      if (found !== undefined) {
        transWord += found;
        i += len;
        matched = true;
        break;
      }
    }

    if (!matched) {
      if (onUnmapped === "passthrough") {
        transWord += ch;
      } else if (onUnmapped === "error") {
        throw new Error(`Unmapped character during reverse transliteration: '${ch}'`);
      }
      i += 1;
    }
  }

  return transWord;
}

function validateOnUnmapped(mode: string): UnmappedBehavior {
  if (mode === "passthrough" || mode === "strip" || mode === "error") {
    return mode;
  }
  throw new Error(
    `Invalid onUnmapped mode '${mode}'. Expected 'passthrough', 'strip', or 'error'.`,
  );
}

/**
 * @deprecated Internal fallback only. Use {@link felig_transliterate} instead.
 */
export function sera_transliterate(
  word: string,
  lang: "am" | "en",
  pack: LanguagePack,
  options?: TransliterateOptions,
) {
  if (!word) return "";
  const onUnmapped = validateOnUnmapped(options?.onUnmapped ?? "passthrough");
  const lookupTable = pack.transliteration.sera.map;
  if (lang === "am") {
    return transliterateToLatin(word, lookupTable, onUnmapped);
  }
  return transliterateFromLatin(word, lookupTable, pack.normalization?.char_map, onUnmapped);
}

/**
 * Transliterates between Amharic and English
 * @param word : English or Amharic word
 * @param lang : language to transliterate from
 * @returns : a transliterated string
 *
 * @example { transliterate Amharic word to English }
 * felig_transliterate("ወንበር","am", amPack) // returns "wenber"
 */
export function felig_transliterate(
  word: string,
  lang: "am" | "en",
  pack: LanguagePack,
  options?: TransliterateOptions,
) {
  if (!word) return "";
  const onUnmapped = validateOnUnmapped(options?.onUnmapped ?? "passthrough");
  const lookupTable = pack.transliteration.felig.map;
  if (lang === "am") {
    return transliterateToLatin(word, lookupTable, onUnmapped);
  }
  return transliterateFromLatin(word, lookupTable, pack.normalization?.char_map, onUnmapped);
}

const transliterate = {
  sera_transliterate,
  felig_transliterate,
};

export default transliterate;
