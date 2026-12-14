// Takes Amharic language words and produces a stem
// ልጆች -> ልጅኦች -> ljoc -> lj -> ልጅ
import { felig_transliterate } from "./transliterator.js";
import type { LanguagePack, StemMode, StemOptions } from "./types.js";

interface AffixEntry {
  cv: string;
  rawLen: number;
  raw: string;
}

interface CachedStemmerData {
  prefixes: AffixEntry[];
  suffixes: AffixEntry[];
  protectedSet: Set<string>;
  lexiconSet: Set<string>;
  defaultMinSingleLen: number;
}

const stemmerCache = new WeakMap<LanguagePack, CachedStemmerData>();

function normalizeHomophones(word: string, pack: LanguagePack): string {
  const charMap = pack.normalization?.char_map;
  if (!charMap) return word;
  let out = "";
  for (const ch of word) {
    out += charMap[ch] ?? ch;
  }
  return out;
}

function compareAffix(a: AffixEntry, b: AffixEntry): number {
  if (b.cv.length !== a.cv.length) return b.cv.length - a.cv.length;
  return a.cv < b.cv ? -1 : a.cv > b.cv ? 1 : 0;
}

function getStemmerData(pack: LanguagePack): CachedStemmerData {
  let cached = stemmerCache.get(pack);
  if (!cached) {
    const suffixRewrites =
      pack.stemmer.suffix_rewrites !== undefined
        ? pack.stemmer.suffix_rewrites
        : { ዎ: "ኦ" };
    const extraCvSuffixes =
      pack.stemmer.extra_cv_suffixes !== undefined
        ? pack.stemmer.extra_cv_suffixes
        : ["tWa", "tuWa", "Wa"];

    const sfxMap = new Map<string, AffixEntry>();
    const addSfx = (cv: string, rawLen: number, raw: string) => {
      if (!cv) return;
      const existing = sfxMap.get(cv);
      if (!existing || rawLen > existing.rawLen) {
        sfxMap.set(cv, { cv, rawLen, raw });
      }
    };

    for (const suffix of pack.stemmer.suffixes || []) {
      const rawLen = Array.from(suffix).length;
      const normSfx = normalizeHomophones(suffix, pack);
      const t = felig_transliterate(normSfx, "am", pack);
      addSfx(t, rawLen, normSfx);
      for (const [fromPrefix, toPrefix] of Object.entries(suffixRewrites)) {
        if (suffix.startsWith(fromPrefix)) {
          const altSuffix = `${toPrefix}${suffix.substring(fromPrefix.length)}`;
          const altT = felig_transliterate(normalizeHomophones(altSuffix, pack), "am", pack);
          addSfx(altT, rawLen, altSuffix);
        }
      }
    }
    for (const extra of extraCvSuffixes) {
      if (extra) {
        addSfx(extra, extra === "Wa" ? 1 : 2, extra);
      }
    }

    const pfxMap = new Map<string, AffixEntry>();
    for (const prefix of pack.stemmer.prefixes || []) {
      const rawLen = Array.from(prefix).length;
      const normPfx = normalizeHomophones(prefix, pack);
      const t = felig_transliterate(normPfx, "am", pack);
      if (t && !pfxMap.has(t)) {
        pfxMap.set(t, { cv: t, rawLen, raw: normPfx });
      }
    }

    const protectedSet = new Set<string>(
      (pack.stemmer.protected_words || []).map((w) => normalizeHomophones(w, pack)),
    );
    const lexiconSet = new Set<string>(protectedSet);
    for (const w of pack.stemmer.lexicon || []) {
      if (w) lexiconSet.add(normalizeHomophones(w, pack));
    }
    for (const w of Object.keys(pack.sentiment?.positive_words || {})) {
      if (w) lexiconSet.add(normalizeHomophones(w, pack));
    }
    for (const w of Object.keys(pack.sentiment?.negative_words || {})) {
      if (w) lexiconSet.add(normalizeHomophones(w, pack));
    }

    cached = {
      suffixes: Array.from(sfxMap.values()).sort(compareAffix),
      prefixes: Array.from(pfxMap.values()).sort(compareAffix),
      protectedSet,
      lexiconSet,
      defaultMinSingleLen: pack.stemmer.min_single_affix_stem_length ?? 3,
    };
    stemmerCache.set(pack, cached);
  }
  return cached;
}

function charCount(s: string): number {
  return Array.from(s).length;
}

function isLatinVowel(c: string): boolean {
  const lc = c.toLowerCase();
  return lc === "a" || lc === "e" || lc === "i" || lc === "o" || lc === "u";
}

function matchProtectedWord(
  candidate: string,
  protectedSet: Set<string>,
  rawPrefixes: string[],
  pack: LanguagePack,
): string | null {
  if (protectedSet.size === 0 || !candidate) return null;
  const normCand = normalizeHomophones(candidate, pack);
  if (protectedSet.has(normCand)) return normCand;
  for (const prefix of rawPrefixes) {
    const normPfx = normalizeHomophones(prefix, pack);
    if (normCand.startsWith(normPfx)) {
      const stripped = normCand.substring(normPfx.length);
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
  const directHit = matchProtectedWord(direct, protectedSet, rawPrefixes, pack);
  if (directHit) return directHit;

  const restored = felig_transliterate(`${cv}a`, "en", pack);
  return matchProtectedWord(restored, protectedSet, rawPrefixes, pack);
}

function canStripAffix(
  candidateCv: string,
  affix: AffixEntry,
  mode: StemMode,
  minSingleLen: number,
  lexiconSet: Set<string>,
  pack: LanguagePack,
): boolean {
  if (!candidateCv) return false;
  const am = felig_transliterate(candidateCv, "en", pack);
  const len = charCount(am);
  if (mode === "aggressive") {
    return len >= 2;
  }
  if (affix.rawLen === 1 || affix.raw === "እን" || affix.raw === "አት") {
    if (len >= minSingleLen) return true;
    if (len >= 2) {
      if (lexiconSet.has(am)) return true;
      const withA = felig_transliterate(`${candidateCv}a`, "en", pack);
      if (lexiconSet.has(withA)) return true;
    }
    return false;
  }
  return len >= 2;
}

function tryRestoreElidedA(
  candidateCv: string,
  strippedCv: string,
  lexiconSet: Set<string>,
  protectedSet: Set<string>,
  pack: LanguagePack,
): string {
  if (!strippedCv.startsWith("a")) return candidateCv;
  const direct = felig_transliterate(candidateCv, "en", pack);
  if (lexiconSet.has(direct) || protectedSet.has(direct)) return candidateCv;
  const restoredCv = `${candidateCv}a`;
  const restored = felig_transliterate(restoredCv, "en", pack);
  if (lexiconSet.has(restored) || protectedSet.has(restored)) {
    return restoredCv;
  }
  return candidateCv;
}

const OUTER_PREPOSITIONS = new Set(["የ", "በ", "ከ", "ለ"]);

/**
 * Takes an Amharic word and returns the stem through affix-removal with longest match.
 * Supports `mode: "light"` (default, conservative for search) and `mode: "aggressive"`.
 *
 * Affix stripping order:
 * 1. Suffix Pass 1 & Pass 2 (up to 2 suffixes, with -a vowel-elision restoration)
 * 2. Prefix Pass 1 & Pass 2 (up to 2 prefixes)
 * 3. Reduplication removal (`XaX` or frequentative `CaCe`)
 */
export function stem(word: string, pack: LanguagePack, options?: StemOptions): string {
  if (!word) return "";

  const mode: StemMode = options?.mode ?? "light";
  const { prefixes, suffixes, protectedSet, lexiconSet, defaultMinSingleLen } =
    getStemmerData(pack);
  const minSingleLen = options?.minSingleAffixStemLength ?? defaultMinSingleLen;
  const rawPrefixes = pack.stemmer.prefixes || [];
  const normWord = normalizeHomophones(word, pack);

  const rawHit = matchProtectedWord(word, protectedSet, rawPrefixes, pack);
  if (rawHit) return rawHit;
  if (normWord !== word) {
    const normHit = matchProtectedWord(normWord, protectedSet, rawPrefixes, pack);
    if (normHit) return normHit;
  }

  if (mode === "light" && lexiconSet.has(normWord)) {
    return normWord;
  }

  let cvString = felig_transliterate(normWord, "am", pack);

  // 1. Suffix stripping (up to 2 passes)
  for (let pass = 0; pass < 2; pass++) {
    let stripped = false;
    for (const sfx of suffixes) {
      if (cvString.endsWith(sfx.cv)) {
        const candidate = cvString.slice(0, cvString.length - sfx.cv.length);
        if (canStripAffix(candidate, sfx, mode, minSingleLen, lexiconSet, pack)) {
          cvString = tryRestoreElidedA(candidate, sfx.cv, lexiconSet, protectedSet, pack);
          stripped = true;
          break;
        }
      }
    }
    if (!stripped) break;

    const hit = matchProtectedCv(cvString, protectedSet, rawPrefixes, pack);
    if (hit) return hit;

    if (mode === "light" && lexiconSet.has(felig_transliterate(cvString, "en", pack))) {
      break;
    }
  }

  // 2. Prefix stripping (up to 2 passes, skipped in light mode if already a known lexicon root)
  const skipPrefix =
    mode === "light" && lexiconSet.has(felig_transliterate(cvString, "en", pack));
  if (mode === "light" && !skipPrefix) {
    const amCurr = felig_transliterate(cvString, "en", pack);
    for (const prep of OUTER_PREPOSITIONS) {
      if (amCurr.startsWith(prep)) {
        const stripped = amCurr.slice(prep.length);
        if (lexiconSet.has(stripped)) {
          return stripped;
        }
      }
    }
  }
  if (!skipPrefix) {
    for (let pass = 0; pass < 2; pass++) {
      let stripped = false;
      for (const pfx of prefixes) {
        if (pass === 1 && OUTER_PREPOSITIONS.has(pfx.raw)) continue;
        if (cvString.startsWith(pfx.cv)) {
          const candidate = cvString.slice(pfx.cv.length);
          const lastPfxChar = pfx.cv[pfx.cv.length - 1];
          if (
            candidate.length > 0 &&
            !isLatinVowel(lastPfxChar) &&
            isLatinVowel(candidate[0]) &&
            !felig_transliterate(cvString, "en", pack).startsWith(pfx.raw)
          ) {
            continue;
          }
          if (canStripAffix(candidate, pfx, mode, minSingleLen, lexiconSet, pack)) {
            cvString = candidate;
            stripped = true;
            break;
          }
        }
      }
      if (!stripped) break;

      const hit = matchProtectedCv(cvString, protectedSet, rawPrefixes, pack);
      if (hit) return hit;

      if (mode === "light" && lexiconSet.has(felig_transliterate(cvString, "en", pack))) {
        break;
      }
    }
  }

  // 3. Reduplication removal: XaX or frequentative CaCe
  if (cvString.length >= 3) {
    const half = Math.floor(cvString.length / 2);
    if (
      cvString.length % 2 === 1 &&
      half >= 2 &&
      cvString[half].toLowerCase() === "a" &&
      cvString.slice(0, half).toLowerCase() === cvString.slice(half + 1).toLowerCase()
    ) {
      cvString = cvString.slice(0, half);
    } else if (cvString.length >= 6) {
      for (let i = 2; i <= cvString.length - 4; i++) {
        const c1 = cvString[i];
        const v1 = cvString[i + 1];
        const c2 = cvString[i + 2];
        const v2 = cvString[i + 3];
        if (
          !isLatinVowel(c1) &&
          v1 === "a" &&
          c2.toLowerCase() === c1.toLowerCase() &&
          v2 === "e"
        ) {
          const candidate = cvString.slice(0, i) + cvString.slice(i + 2);
          if (charCount(felig_transliterate(candidate, "en", pack)) >= 2) {
            cvString = candidate;
          }
          break;
        }
      }
    }
  }

  return felig_transliterate(cvString, "en", pack);
}

export default stem;
