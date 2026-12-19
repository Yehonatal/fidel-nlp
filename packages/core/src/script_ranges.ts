import type { LanguagePack } from "./types.js";

export const DEFAULT_ETHIOPIC_RANGES = ["1200-137F", "1380-139F", "2D80-2DDF", "AB00-AB2F"];

const ETHIOPIC_PUNCT_NUM_START = 0x1360;
const ETHIOPIC_PUNCT_NUM_END = 0x137f;

const scriptCharClassCache = new WeakMap<LanguagePack, string>();
const wordCharClassCache = new WeakMap<LanguagePack, string>();

function formatCodepoint(cp: number): string {
  return `\\u{${cp.toString(16).toUpperCase()}}`;
}

function parseRanges(ranges?: string[]): Array<[number, number]> {
  const effective = ranges && ranges.length > 0 ? ranges : DEFAULT_ETHIOPIC_RANGES;
  const parsed: Array<[number, number]> = [];

  for (const range of effective) {
    const [startHex, endHex] = range.split("-");
    const start = Number.parseInt(startHex ?? "", 16);
    const end = Number.parseInt(endHex ?? startHex ?? "", 16);
    if (
      !(Number.isFinite(start) && Number.isFinite(end)) ||
      start < 0 ||
      end > 0x10ffff ||
      start > end
    ) {
      continue;
    }
    parsed.push([start, end]);
  }

  return parsed.length > 0 ? parsed : [[0x1200, 0x137f]];
}

function formatRanges(ranges: Array<[number, number]>): string {
  return ranges
    .map(([start, end]) =>
      start === end ? formatCodepoint(start) : `${formatCodepoint(start)}-${formatCodepoint(end)}`,
    )
    .join("");
}

/**
 * Converts hex range strings (e.g. `["1200-137F", "2D80-2DDF"]`) into a regex character-class interior
 * compatible with JS Unicode (`u`) RegExp flag.
 */
export function buildScriptCharClass(ranges?: string[]): string {
  return formatRanges(parseRanges(ranges));
}

/**
 * Same as {@link buildScriptCharClass}, but excludes Ethiopic punctuation and numerals
 * (`U+1360..U+137F`) so word scans do not swallow trailing `።`, `፣`, `፡`, `፧`, `፨`, etc.
 */
export function buildWordCharClass(ranges?: string[]): string {
  const filtered: Array<[number, number]> = [];

  for (const [start, end] of parseRanges(ranges)) {
    if (end < ETHIOPIC_PUNCT_NUM_START || start > ETHIOPIC_PUNCT_NUM_END) {
      filtered.push([start, end]);
      continue;
    }
    if (start < ETHIOPIC_PUNCT_NUM_START) {
      filtered.push([start, ETHIOPIC_PUNCT_NUM_START - 1]);
    }
    if (end > ETHIOPIC_PUNCT_NUM_END) {
      filtered.push([ETHIOPIC_PUNCT_NUM_END + 1, end]);
    }
  }

  return filtered.length > 0 ? formatRanges(filtered) : "\\u{1200}-\\u{135F}";
}

export function getScriptCharClass(pack: LanguagePack): string {
  let cached = scriptCharClassCache.get(pack);
  if (!cached) {
    cached = buildScriptCharClass(pack.meta?.unicode_ranges);
    scriptCharClassCache.set(pack, cached);
  }
  return cached;
}

export function getWordCharClass(pack: LanguagePack): string {
  let cached = wordCharClassCache.get(pack);
  if (!cached) {
    cached = buildWordCharClass(pack.meta?.unicode_ranges);
    wordCharClassCache.set(pack, cached);
  }
  return cached;
}
