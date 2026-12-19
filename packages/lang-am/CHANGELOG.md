# @fidel-tools/lang-am Changelog

All notable changes to this package will be documented in this file.

---

## [0.4.6] - 2026-12-19

### Changed
- Bumped `meta.version` to `0.4.6` and synchronized `packages/py-fidel-tools/fidel_tools/lang_am/am.json`.
- Removed duplicate root `am.json` from published `files` (now shipped only under `dist/am.json`).

## [0.4.5] - 2026-12-14

### Changed
- Added `"ኣት"` plural suffix and expanded `stemmer.lexicon` with high-frequency roots (`አመት`, `በፊት`, `ፊት`, `መስሪያ`, `ተጨማሪ`, `እንስሳ`) and Amharic cardinal numerals (`አንድ`–`ሺህ`, including `ሀያ`).
- Synchronized `am.json` into `packages/py-fidel-tools/fidel_tools/lang_am/am.json` and bumped `meta.version` to `0.4.5`.

## [0.4.0] - 2026-12-09

### Changed
- Generated canonical `transliteration.felig.map`, `transliteration.sera.map`, 39-entry 7-order `normalization.char_map`, and 25-entry `labialized_map` via `scripts/generate-am-pack.mjs`.
- Fixed `ሃ/ሓ/ኃ → ha`, `ኻ → Ka`, `ዐ/ዓ/ዕ → a/I` (no `ኧ` collision), and inverted normalization mappings (`ሀ→ሃ`, `ጸ→ፀ` fixed to `ሐ/ኀ/ሃ→ሀ`, `ፀ→ጸ`; `ኸ` unmapped).
- Rebuilt `stopwords` to 180 function words only; audited `tokenization.exceptions`; trimmed `protected_words` to 4 and added 52-word `stemmer.lexicon`.
- Synchronized `am.json` into `packages/py-fidel-tools/fidel_tools/lang_am/am.json` and bumped `meta.version` to `0.4.0`.

## [0.3.0] - 2026-12-05

### Added
- Populated `sentiment` configuration with 41 `positive_words`, 40 `negative_words`, 8 `negators`, 3 `negation_prefixes`, 5 `intensifiers`, and `neutral_threshold: 0.15`.
- Synchronized `am.json` into `fidel-tools` Python bindings and bumped `meta.version` to `0.3.0`.

## [0.2.0] - 2026-12-05

### Added
- Added missing `"፼": "10000"` entry to `numbers.ethiopic_to_arabic`.
- Expanded `stemmer.protected_words` from 3 to 29 common Amharic roots prone to over-stemming (zero overlap with `stopwords`).
- Added automated `node --test` pack validation suite (`tests/am-pack.test.mjs`).
- Synchronized `am.json` into `fidel-tools` Python bindings and bumped `meta.version` to `0.2.0`.

## [0.1.10] - 2026-11-28

### Changed
- Updated `meta.version` to `0.1.10` and kept `am.json` synchronized with `fidel-tools` Python bindings.
- Refined sentence terminator and protected abbreviation rules so `፡` acts as a word separator rather than a sentence boundary.

## [0.1.0] - 2026-06-13

### Added
- **Cleaned stopword list**: Expanded to 435+ academic stopwords, excluding context-dependent words like "በፊት", "ቤት", and "ፊት".
- **Expanded abbreviation list**: Built out 578+ standard contractions and exceptions.
- **Affix deduplication**: Deduped all stemmer prefixes and suffixes.
- **Protected words list**: Protected proper nouns like "ኢትዮጵያ", "አፍሪካ", and "አዲስ አበባ" from stemming.
- **NPM Config**: Configured files mapping for registry publishing.
