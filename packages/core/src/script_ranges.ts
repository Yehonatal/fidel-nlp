import type { LanguagePack } from "./types.js";

export const DEFAULT_ETHIOPIC_RANGES = ["1200-137F", "1380-139F", "2D80-2DDF", "AB00-AB2F"];

const scriptCharClassCache = new WeakMap<LanguagePack, string>();

function formatCodepoint(cp: number): string {
  return `\\u{${cp.toString(16).toUpperCase()}}`;
}

/**
 * Converts hex range strings (e.g. `["1200-137F", "2D80-2DDF"]`) into a regex character-class interior
 * compatible with JS Unicode (`u`) RegExp flag.
 */
export function buildScriptCharClass(ranges?: string[]): string {
  const effective = ranges && ranges.length > 0 ? ranges : DEFAULT_ETHIOPIC_RANGES;
  const parts: string[] = [];

  for (const range of effective) {
    const [startHex, endHex] = range.split("-");
    const start = Number.parseInt(startHex ?? "", 16);
    const end = Number.parseInt((endHex ?? startHex) ?? "", 16);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end > 0x10ffff || start > end) {
      continue;
    }
    if (start === end) {
      parts.push(formatCodepoint(start));
    } else {
      parts.push(`${formatCodepoint(start)}-${formatCodepoint(end)}`);
    }
  }

  if (parts.length === 0) {
    return "\\u{1200}-\\u{137F}";
  }
  return parts.join("");
}

export function getScriptCharClass(pack: LanguagePack): string {
  let cached = scriptCharClassCache.get(pack);
  if (!cached) {
    cached = buildScriptCharClass(pack.meta?.unicode_ranges);
    scriptCharClassCache.set(pack, cached);
  }
  return cached;
}
