# @fidel-tools/validate-pack Changelog

All notable changes to this package will be documented in this file.

---

## [0.4.6] - 2026-12-19

### Fixed
- Updated `fixPack` to detect cycles of any length, flatten multi-hop acyclic chains to their terminal target, and deduplicate `stemmer.lexicon`.
- Rejected non-positive numeric strings in `numbers.ethiopic_to_arabic`.
- Reported `fs.writeFileSync` failures in JSON output under `--fix --json`.

## [0.4.5] - 2026-12-14

### Changed
- Aligned workspace package version to `0.4.5`.

## [0.4.0] - 2026-12-09

### Added
- Validated `normalization.expand_labialized`, `normalization.gemination_collapse_to`, `stemmer.lexicon`, and `stemmer.min_single_affix_stem_length`.
- Added heuristic validation rejecting suspicious/corrupted `tokenization.exceptions` entries (missing `[./-]` separator or mismatched expansion).

## [0.3.0] - 2026-12-05

### Added
- Added strict validation for `sentiment.positive_words`, `sentiment.negative_words`, `sentiment.intensifiers`, `sentiment.negators`, `sentiment.negation_prefixes`, and `sentiment.neutral_threshold` (`[0, 1]`).
- Validated `normalization.labialized_char_map` alongside `meta.unicode_ranges`.

## [0.2.0] - 2026-12-05

### Added
- Enforced required `LanguagePack` blocks (`meta`, `stopwords`, `stemmer`, `transliteration`) and added validation for `numbers`, `sentiment`, `ner`, and `stopword_affixes`.
- Added detection for empty strings/keys, self-mappings, and multi-hop normalization chains in `char_map`.
- Added `info` diagnostics and `{ pedantic?: boolean }` option for transliteration collisions and un-normalized homophones in word lists.
- Added `--strict`, `--pedantic`, `--json`, `--help`, and multi-file CLI support in `validate-pack`.
- Added unit and CLI test suite (`tests/validate-pack.test.mjs`).

### Changed
- Made `fixPack()` immutable via `structuredClone` and extended it to strip empty strings, self-mappings, and flatten 2-hop chains in `char_map`.

## [0.1.10] - 2026-11-28

### Changed
- Aligned package release version to `0.1.10` alongside workspace packages.

## [0.1.0] - 2026-06-13

### Added
- **Language Pack Validator CLI**: Enforces language pack schema consistency and cycle checks.
- **Auto-Fix Option**: Added the `--fix` CLI flag to automatically prune duplicate entries and resolve stopwords overlapping with protected words.
- **NPM Config**: Configured files mapping for registry publishing.
