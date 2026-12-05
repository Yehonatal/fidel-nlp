import type { LanguagePack } from "./types.js";

interface CachedNormalizer {
  charMap: Record<string, string>;
  labializedMap: Record<string, string>;
  hasMaps: boolean;
  geminationRegex: RegExp | null;
  geminationReplacement: string;
}

const normalizerCache = new WeakMap<LanguagePack, CachedNormalizer>();

function getCachedNormalizer(pack: LanguagePack): CachedNormalizer | null {
  if (!pack.normalization) {
    return null;
  }

  let cached = normalizerCache.get(pack);
  if (!cached) {
    const charMap = pack.normalization.char_map || {};
    const labializedMap = pack.normalization.labialized_map || {};
    const hasMaps = Object.keys(charMap).length > 0 || Object.keys(labializedMap).length > 0;

    const threshold = pack.normalization.gemination_threshold;
    const hasGemination = threshold !== undefined && threshold > 0;
    const geminationRegex = hasGemination ? new RegExp(`([^\\s])\\1{${threshold},}`, "g") : null;
    const geminationReplacement = hasGemination ? "$1".repeat(threshold) : "";

    cached = {
      charMap,
      labializedMap,
      hasMaps,
      geminationRegex,
      geminationReplacement,
    };
    normalizerCache.set(pack, cached);
  }
  return cached;
}

/**
 * Normalizes Amharic text by applying character mapping,
 * labialized sequence normalization, and gemination collapse.
 *
 * @param text The input string to normalize.
 * @param pack The language pack containing normalization configuration.
 * @returns The normalized string.
 */
export function normalize(text: string, pack: LanguagePack): string {
  if (!text) {
    return "";
  }

  const cached = getCachedNormalizer(pack);
  if (!cached) {
    return text;
  }

  let normalized = text;

  // 1 & 2. Apply char_map and labialized_map in a single pass over characters
  if (cached.hasMaps) {
    const { charMap, labializedMap } = cached;
    const chars = normalized.split("");
    for (let i = 0; i < chars.length; i++) {
      let char = chars[i];
      if (charMap[char] !== undefined) {
        char = charMap[char];
      }
      if (labializedMap[char] !== undefined) {
        char = labializedMap[char];
      }
      chars[i] = char;
    }
    normalized = chars.join("");
  }

  // 3. Collapse gemination using cached RegExp
  if (cached.geminationRegex) {
    cached.geminationRegex.lastIndex = 0;
    normalized = normalized.replace(cached.geminationRegex, cached.geminationReplacement);
  }

  return normalized;
}

export default normalize;
