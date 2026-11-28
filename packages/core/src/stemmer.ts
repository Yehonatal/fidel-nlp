// Takes Amharic language words and produces a stem
// ልጆች -> ልጅኦች -> ljoc -> lj -> ልጅ
import { felig_transliterate } from "./transliterator.js";
import type { LanguagePack } from "./types.js";

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface CachedAffixes {
  prefixes: string[];
  suffixes: string[];
  protectedSet: Set<string>;
}

const affixCache = new WeakMap<LanguagePack, CachedAffixes>();

function getAffixes(pack: LanguagePack): CachedAffixes {
  let cached = affixCache.get(pack);
  if (!cached) {
    const sfxSet = new Set<string>();
    for (const suffix of pack.stemmer.suffixes || []) {
      const t = felig_transliterate(suffix, "am", pack);
      if (t) sfxSet.add(t);
      if (suffix.startsWith("ዎ")) {
        const altSuffix = "ኦ" + suffix.substring(1);
        const altT = felig_transliterate(altSuffix, "am", pack);
        if (altT) sfxSet.add(altT);
      }
    }
    sfxSet.add("Wa"); // Special case for ሯ

    const pfxSet = new Set<string>();
    for (const prefix of pack.stemmer.prefixes || []) {
      const t = felig_transliterate(prefix, "am", pack);
      if (t) pfxSet.add(t);
    }

    const protectedSet = new Set<string>(pack.stemmer.protected_words || []);

    cached = {
      suffixes: Array.from(sfxSet).sort((a, b) => b.length - a.length),
      prefixes: Array.from(pfxSet).sort((a, b) => b.length - a.length),
      protectedSet,
    };
    affixCache.set(pack, cached);
  }
  return cached;
}

function normalizeHomophones(word: string, pack: LanguagePack): string {
  const charMap = pack.normalization?.char_map;
  if (!charMap) return word;
  let out = "";
  for (const ch of word) {
    out += charMap[ch] ?? ch;
  }
  return out;
}

function hasMinimumStemLength(cv: string, pack: LanguagePack): boolean {
  if (!cv) return false;
  const am = felig_transliterate(cv, "en", pack);
  return am.length >= 2;
}

/**
 * Takes an Amharic word and returns the stem through affix-removal with longest match.
 * @param word : word possibly containing one or more affix
 * @param pack : the language pack configuration
 * @returns : the stem of the word passed
 *
 * @example {stem word with affix}
 * stem("ልጆቻቸውን", amPack) // returns "ልጅ"
 */
export function stem(word: string, pack: LanguagePack): string {
  if (!word) return "";

  const { prefixes, suffixes, protectedSet } = getAffixes(pack);
  const normWord = normalizeHomophones(word, pack);

  if (protectedSet.size > 0) {
    if (protectedSet.has(word)) return word;
    if (protectedSet.has(normWord)) return normWord;
    for (const prefix of pack.stemmer.prefixes || []) {
      if (word.startsWith(prefix)) {
        const stripped = word.substring(prefix.length);
        if (protectedSet.has(stripped)) {
          return stripped;
        }
      }
    }
  }

  let cv_string = felig_transliterate(normWord, "am", pack); // consonant-vowel string

  // Remove suffixes (guarding minimum stem length)
  for (const sfx of suffixes) {
    if (cv_string.endsWith(sfx)) {
      const candidate = cv_string.slice(0, cv_string.length - sfx.length);
      if (hasMinimumStemLength(candidate, pack)) {
        cv_string = candidate;
        break;
      }
    }
  }

  // Check if stripping suffix revealed a protected word (with or without a leading prefix)
  if (protectedSet.size > 0) {
    const afterSuffix = felig_transliterate(cv_string, "en", pack);
    if (protectedSet.has(afterSuffix)) return afterSuffix;
    for (const prefix of pack.stemmer.prefixes || []) {
      if (afterSuffix.startsWith(prefix)) {
        const stripped = afterSuffix.substring(prefix.length);
        if (protectedSet.has(stripped)) return stripped;
      }
    }
  }

  // Remove prefixes (guarding minimum stem length)
  for (const pfx of prefixes) {
    if (cv_string.startsWith(pfx)) {
      const candidate = cv_string.slice(pfx.length);
      if (hasMinimumStemLength(candidate, pack)) {
        cv_string = candidate;
        break;
      }
    }
  }

  if (protectedSet.size > 0) {
    const afterPrefix = felig_transliterate(cv_string, "en", pack);
    if (protectedSet.has(afterPrefix)) return afterPrefix;
  }

  // Remove infixes (reduplication)
  if (cv_string.length >= 4 && /.+([^aeiou])[aeiou]\1[aeiou].?/i.test(cv_string)) {
    cv_string = cv_string.replace(/\S\S[^aeiou][aeiou]/i, cv_string[0] + cv_string[1]);
  } else if (cv_string.length >= 3 && /^(.+)a\1$/i.test(cv_string)) {
    cv_string = cv_string.replace(new RegExp(`${escapeRegExp("a")}.+`, "i"), "");
  }

  return felig_transliterate(cv_string, "en", pack);
}

export default stem;
