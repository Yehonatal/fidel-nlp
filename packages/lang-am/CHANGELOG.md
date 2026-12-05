# @fidel-tools/lang-am Changelog

All notable changes to this package will be documented in this file.

---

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
