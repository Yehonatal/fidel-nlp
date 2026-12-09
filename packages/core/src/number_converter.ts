import type { LanguagePack } from "./types.js";

const DEFAULT_ETHIOPIC_NUMERALS: Record<string, number> = {
  "፩": 1,
  "፪": 2,
  "፫": 3,
  "፬": 4,
  "፭": 5,
  "፮": 6,
  "፯": 7,
  "፰": 8,
  "፱": 9,
  "፲": 10,
  "፳": 20,
  "፴": 30,
  "፵": 40,
  "፶": 50,
  "፷": 60,
  "፸": 70,
  "፹": 80,
  "፺": 90,
  "፻": 100,
  "፼": 10000,
};

interface CachedNumberConverter {
  numeralMap: Record<string, number>;
  regex: RegExp;
}

const numberConverterCache = new WeakMap<LanguagePack, CachedNumberConverter>();

function buildNumeralMap(pack?: LanguagePack): Record<string, number> {
  const map: Record<string, number> = { ...DEFAULT_ETHIOPIC_NUMERALS };
  const configured = pack?.numbers?.ethiopic_to_arabic;
  if (configured) {
    for (const [k, v] of Object.entries(configured)) {
      const parsed = Number(v);
      if (Number.isFinite(parsed) && parsed > 0) {
        map[k] = parsed;
      }
    }
  }
  return map;
}

function getCachedConverter(pack: LanguagePack): CachedNumberConverter {
  let cached = numberConverterCache.get(pack);
  if (!cached) {
    const numeralMap = buildNumeralMap(pack);
    const chars = Object.keys(numeralMap)
      .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("");
    cached = {
      numeralMap,
      regex: new RegExp(`[${chars}]+`, "g"),
    };
    numberConverterCache.set(pack, cached);
  }
  return cached;
}

/**
 * Parses a pure Ethiopic numeral sequence (e.g. `፲፱፻፹፯`, `፳፫`, `፪፼`) into an Arabic integer.
 * Returns `null` if the token is empty or contains non-numeral characters.
 */
export function ethiopicToArabicNumber(token: string, pack?: LanguagePack): number | null {
  if (!token) return null;

  const numeralMap = pack ? getCachedConverter(pack).numeralMap : DEFAULT_ETHIOPIC_NUMERALS;
  let total = 0;
  let section = 0;
  let current = 0;

  for (const ch of token) {
    const val = numeralMap[ch];
    if (val === undefined) {
      return null;
    }

    if (val === 10000) {
      const mult = section + current;
      if (mult === 0 && total > 0) {
        total *= 10000;
      } else {
        total += (mult === 0 ? 1 : mult) * 10000;
      }
      section = 0;
      current = 0;
    } else if (val === 100) {
      section += (current === 0 ? 1 : current) * 100;
      current = 0;
    } else {
      current += val;
    }
  }

  return total + section + current;
}

/**
 * Converts all Ethiopic numeral sequences within text to Arabic decimal numbers.
 *
 * @param text Input text potentially containing Ethiopic numerals.
 * @param pack Language pack with optional `numbers.ethiopic_to_arabic` overrides.
 * @returns Text with Ethiopic numerals replaced by Arabic digits.
 */
export function convertNumbers(text: string, pack: LanguagePack): string {
  if (!text) return "";

  const { regex } = getCachedConverter(pack);
  regex.lastIndex = 0;
  return text.replace(regex, (match) => {
    const converted = ethiopicToArabicNumber(match, pack);
    return converted !== null ? String(converted) : match;
  });
}

export default convertNumbers;
