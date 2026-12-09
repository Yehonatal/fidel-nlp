# Known Limitations & Linguistic Trade-offs

This document records the exact linguistic boundaries and non-injective cases of Fidel Tools so users can rely on accurate behavior rather than over-claimed guarantees.

## 1. Transliteration (SERA & Felig)

Transliteration between Ethiopic (Ge'ez/Fidel) and ASCII (`sera` and `felig`) is **not lossless** across homophone families:

- **Collapsed homophone families in `felig` and `sera` reverse lookup** (when `char_map` is active, reverse transliteration maps Latin back to the canonical Ethiopic character):
  - `ሐ`, `ሑ`, `ሒ`, `ሓ`, `ሔ`, `ሕ`, `ሖ`, `ሗ` → `ሀ`, `ሁ`, `ሂ`, `ሃ`/`ሀ`, `ሄ`, `ህ`, `ሆ`, `ኋ`
  - `ኀ`, `ኁ`, `ኂ`, `ኃ`, `ኄ`, `ኅ`, `ኆ` → `ሀ`, `ሁ`, `ሂ`, `ሃ`/`ሀ`, `ሄ`, `ህ`, `ሆ`
  - `ሠ`, `ሡ`, `ሢ`, `ሣ`, `ሤ`, `ሥ`, `ሦ`, `ሧ` → `ሰ`, `ሱ`, `ሲ`, `ሳ`, `ሴ`, `ስ`, `ሶ`, `ሷ`
  - `ዐ`, `ዑ`, `ዒ`, `ዓ`, `ዔ`, `ዕ`, `ዖ` → `አ`, `ኡ`, `ኢ`, `አ`, `ኤ`, `እ`, `ኦ`
  - `ኣ` → `አ` (both map to `a`)
  - `ፀ`, `ፁ`, `ፂ`, `ፃ`, `ፄ`, `ፅ`, `ፆ` → `ጸ`, `ጹ`, `ጺ`, `ጻ`, `ጼ`, `ጽ`, `ጾ`
- **Fourth-order `ሃ`**: `ሃ` maps to `ha`, while `ሀ` maps to `he`. In `felig`, `ሀ` and `ሃ` are distinct in forward transliteration, though normalization collapses `ሃ → ሀ`.
- **Unmapped characters**: By default (`onUnmapped: "passthrough"`), Latin text, quotes, hyphens, Ethiopic numerals (`፩-፼`), and punctuation pass through unchanged. Use `{ onUnmapped: "strip" }` or `{ onUnmapped: "error" }` when strict filtering/validation is needed.

## 2. Stemming

- Fidel Tools provides a **rule-based light stemmer** (default `mode: "light"` for search precision) and an optional **aggressive** mode (`mode: "aggressive"` for clustering/recall).
- Without a full morphological root-pattern (templatic) analyzer, irregular broken plurals and internal vowel-template shifts are not always reduced to a single triliteral root.

## 3. Sentiment Analysis (Experimental)

- The lexicon-based sentiment analyzer is **experimental** and relies on a curated Amharic polarity lexicon, negation windowing, and prefix/suffix rules rather than a trained contextual model. Do not rely on it for high-stakes classification without domain evaluation.
