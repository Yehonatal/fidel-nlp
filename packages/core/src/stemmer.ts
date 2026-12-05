// Takes Amharic language words and produces a stem
// ልጆች -> ልጅኦች -> ljoc -> lj -> ልጅ
import { felig_transliterate } from "./transliterator.js";
import type { LanguagePack } from "./types.js";

interface CachedAffixes {
  prefixes: string[];
  suffixes: string[];
  protectedSet: Set<string>;
}

const affixCache = new WeakMap<LanguagePack, CachedAffixes>();

function getAffixes(pack: LanguagePack): CachedAffixes {
  let cached = affixCache.get(pack);
  if (!cached) {
    const suffixRewrites =
      pack.stemmer.suffix_rewrites !== undefined
        ? pack.stemmer.suffix_rewrites
        : { ዎ: "ኦ" };
    const extraCvSuffixes =
      pack.stemmer.extra_cv_suffixes !== undefined
        ? pack.stemmer.extra_cv_suffixes
        : ["Wa"];

    const sfxSet = new Set<string>();
    for (const suffix of pack.stemmer.suffixes || []) {
      const t = felig_transliterate(suffix, "am", pack);
      if (t) sfxSet.add(t);
      for (const [fromPrefix, toPrefix] of Object.entries(suffixRewrites)) {
        if (suffix.startsWith(fromPrefix)) {
          const altSuffix = `${toPrefix}${suffix.substring(fromPrefix.length)}`;
          const altT = felig_transliterate(altSuffix, "am", pack);
          if (altT) sfxSet.add(altT);
        }
      }
    }
    for (const extra of extraCvSuffixes) {
      if (extra) sfxSet.add(extra);
    }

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

function matchProtectedWord(
  candidate: string,
  protectedSet: Set<string>,
  rawPrefixes: string[],
): string | null {
  if (protectedSet.size === 0 || !candidate) return null;
  if (protectedSet.has(candidate)) return candidate;
  for (const prefix of rawPrefixes) {
    if (candidate.startsWith(prefix)) {
      const stripped = candidate.substring(prefix.length);
      if (protectedSet.has(stripped)) {
        return stripped;
      }
    }
  }
  return null;
}

function matchProtectedCv(
  cv: string,
  protectedSet: Set<string>,
  rawPrefixes: string[],
  pack: LanguagePack,
): string | null {
  if (protectedSet.size === 0 || !cv) return null;
  const direct = felig_transliterate(cv, "en", pack);
  const directHit = matchProtectedWord(direct, protectedSet, rawPrefixes);
  if (directHit) return directHit;

  // Restore elided final -a vowel (e.g. አፍሪካ + አችን -> አፍሪካችን -> afrik -> +a -> አፍሪካ)
  const restored = felig_transliterate(`${cv}a`, "en", pack);
  return matchProtectedWord(restored, protectedSet, rawPrefixes);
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
  const rawPrefixes = pack.stemmer.prefixes || [];
  const normWord = normalizeHomophones(word, pack);

  const rawHit = matchProtectedWord(word, protectedSet, rawPrefixes);
  if (rawHit) return rawHit;
  if (normWord !== word) {
    const normHit = matchProtectedWord(normWord, protectedSet, rawPrefixes);
    if (normHit) return normHit;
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

  const afterSuffixHit = matchProtectedCv(cv_string, protectedSet, rawPrefixes, pack);
  if (afterSuffixHit) return afterSuffixHit;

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

  const afterPrefixHit = matchProtectedCv(cv_string, protectedSet, rawPrefixes, pack);
  if (afterPrefixHit) return afterPrefixHit;

  // Remove infixes (reduplication)
  if (cv_string.length >= 4 && /.+([^aeiou])[aeiou]\1[aeiou].?/i.test(cv_string)) {
    cv_string = cv_string.replace(/\S\S[^aeiou][aeiou]/i, cv_string[0] + cv_string[1]);
  } else if (cv_string.length >= 3 && /^(.+)a\1$/i.test(cv_string)) {
    cv_string = cv_string.replace(/a.+/i, "");
  }

  return felig_transliterate(cv_string, "en", pack);
}

export default stem;
