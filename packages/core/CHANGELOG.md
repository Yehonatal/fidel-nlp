# @fidel-tools/core Changelog

All notable changes to this package will be documented in this file.

---

## [0.1.10] - 2026-11-28

### Changed
- Upgraded light stemmer with normalized affix matching, protected lexeme guards, and minimum root-length preservation (accuracy improved from 32.10% to 87.35%).
- Updated sentence segmentation to preserve Ethiopic word separators (`፡`) and abbreviations cleanly (100.00% Boundary F1).
- Maintained WASM fallback parity with `@fidel-tools/core-native` (up to 1.47x speedup on large documents).

## [0.1.0] - 2026-06-13

### Added
- **Normalizer Stage**: Added character mapping, labialization mapping (e.g. `ቷ` -> `ቱዋ`), and configurable gemination collapse.
- **Sentence Tokenizer**: Added clean sentence boundary splitting.
- **Prefix-Aware Stopwords**: Rebuilt `removeStopwords` with prefix-aware boundaries to prevent root word corruption.
- **Integration Tests**: Comprehensive unit and end-to-end integration test coverage for the pipeline stages.
- **NPM Config**: Added `files` array and `publishConfig` for public registry distribution.
