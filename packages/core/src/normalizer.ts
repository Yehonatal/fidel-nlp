import type { LanguagePack, NormalizeOptions } from "./types.js";

interface CachedNormalizer {
  charMap: Record<string, string>;
  labializedMap: Record<string, string>;
  hasCharMap: boolean;
  hasLabializedMap: boolean;
  defaultExpandLabialized: boolean;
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
    const hasCharMap = Object.keys(charMap).length > 0;
    const hasLabializedMap = Object.keys(labializedMap).length > 0;
    const defaultExpandLabialized = pack.normalization.expand_labialized ?? false;

    const threshold = pack.normalization.gemination_threshold;
    const collapseTo = pack.normalization.gemination_collapse_to;
    const hasGemination = threshold !== undefined && threshold > 0;

    let geminationRegex: RegExp | null = null;
    let geminationReplacement = "";
    if (hasGemination) {
      if (collapseTo !== undefined && collapseTo > 0) {
        // Collapse runs of >= threshold down to collapseTo
        geminationRegex = new RegExp(`([^\\s])\\1{${threshold - 1},}`, "gu");
        geminationReplacement = "$1".repeat(collapseTo);
      } else {
        // Legacy mode: collapse runs of > threshold down to threshold
        geminationRegex = new RegExp(`([^\\s])\\1{${threshold},}`, "gu");
        geminationReplacement = "$1".repeat(threshold);
      }
    }

    cached = {
      charMap,
      labializedMap,
      hasCharMap,
      hasLabializedMap,
      defaultExpandLabialized,
      geminationRegex,
      geminationReplacement,
    };
    normalizerCache.set(pack, cached);
  }
  return cached;
}

/**
 * Normalizes Amharic text by applying character mapping,
 * optional labialized sequence expansion (opt-in), and gemination collapse.
 *
 * @param text The input string to normalize.
 * @param pack The language pack containing normalization configuration.
 * @param options Optional normalization options (`{ expandLabialized?: boolean }`).
 * @returns The normalized string.
 */
export function normalize(text: string, pack: LanguagePack, options?: NormalizeOptions): string {
  if (!text) {
    return "";
  }

  const cached = getCachedNormalizer(pack);
  if (!cached) {
    return text;
  }

  const expandLabialized = options?.expandLabialized ?? cached.defaultExpandLabialized;
  const applyLabialized = expandLabialized && cached.hasLabializedMap;
  let normalized = text;

  // 1 & 2. Apply char_map and (if enabled) labialized_map in a single pass over Unicode scalar values
  if (cached.hasCharMap || applyLabialized) {
    const { charMap, labializedMap } = cached;
    const chars = Array.from(normalized);
    for (let i = 0; i < chars.length; i++) {
      let char = chars[i];
      if (charMap[char] !== undefined) {
        char = charMap[char];
      }
      if (applyLabialized && labializedMap[char] !== undefined) {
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
