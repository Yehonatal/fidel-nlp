# @fidel-tools/core Changelog

All notable changes to this package will be documented in this file.

---

## [0.4.6] - 2026-12-19

### Added
- `Pipeline.dispose()` to free underlying WASM instances.
- `Pipeline.ethiopicToArabicNumber(input)` returning `number | null`.

### Fixed
- Excluded Ethiopic punctuation and numerals (`U+1360..U+137F`) from stopword word-scanning regex so stopwords adjacent to `።`, `፣`, `፡`, `፧`, `፨` are removed properly.
- Aligned `sentenceTokenize`/`wordTokenize` preposition + dotted abbreviation boundary protection, multi-dot version protection (`(?<=\d)\.(?=\d)`), escaped `-` in character classes, and empty-boundary filtering.
- Iterated Unicode scalar values (`Array.from`) with the `u` flag in `normalize`.
- Validated `onUnmapped` modes in `felig_transliterate`/`sera_transliterate` and aligned `Pipeline` defaults (`sentence_boundaries`, `isNativeEnabled`, `stem(word, {})`, `indexQuery("")`).

## [0.4.5] - 2026-12-14

### Fixed
- **Stemmer (`stem`)**: Added guarded `-አት` plural suffix checks (`canStripAffix`) so productive `-at` plurals strip without over-stemming short roots (`እናት`, `አባት`, `እሳት`), and added light-mode outer-preposition (`የ`/`በ`/`ከ`/`ለ`) lexicon lookup before prefix stripping (`የተጨማሪ → ተጨማሪ`, `ከሃያ → ሀያ`, `በመስሪያ → መስሪያ`) with full Rust/WASM and Python parity.

## [0.4.0] - 2026-12-09

### Fixed
- **Transliterator**: Added `onUnmapped` (`"passthrough"` default, `"strip"`, `"error"`) so Latin, punctuation, and Ethiopic numerals pass through unchanged by default.
- **Normalizer**: Made `labialized_map` opt-in (`expandLabialized: false` default) and collapsed 3+ repeated characters to `gemination_collapse_to` (1).
- **Stemmer**: Fixed reduplication parity with Rust (`XaX` + `CaCe`), added `minSingleAffixStemLength` (3) + `lexicon` guard, fixed `-a` vowel elision (`ከተማችን → ከተማ`), added 2-pass multi-affix stripping and `mode: "light" | "aggressive"`.
- **Lexical Analyzer & Tokenizers**: Replaced unanchored `replaceAll` with token-boundary exception matching; added `« »`, `፧`, `፨`, `፡፡` handling.
- **Stopword Remover**: Normalized stopwords/tokens at match time and dropped whole tokens without orphaned affixes.
- **Sentiment *(Experimental)***: Added 3-token trailing negation lookahead, 2-token TTL decay, and conjugated negative verb handling.
- **Number Converter & Term Weighter**: Fixed stacked `፼` (`፩፼፼ → 100000000`), switched to smoothed IDF (`ln((N + 1) / (df + 1)) + 1`), and documented TF normalization.

## [0.3.0] - 2026-12-05

### Added
- **Schema-Driven Sentiment Analysis (`analyzeSentiment`, `Pipeline.analyzeSentiment`)**: Computes polarity (`positive`, `negative`, `neutral`) and `tanh`-bounded score using declarative JSON lexicons, preceding and SOV trailing negators, morphological `negation_prefixes`, and `intensifiers`.

### Changed
- **Language-Agnostic Engine**: Reads labialized vowel forms (`ዋ → አ` / `Ca` rules) and script Unicode ranges directly from `LanguagePack` instead of hardcoding Amharic/base-Fidel defaults.
- **Sentiment Stopword & Negation Ordering**: Excluded stopwords and sub-2-character stems from stemmed lexicon lookups and checked `negation_prefixes` before stemming.

## [0.2.0] - 2026-12-05

### Added
- **Word Tokenizer (`wordTokenize`)**: Splits on spaces, hulet neteb (`፡`), and punctuation while preserving configured abbreviations (`ት/ቤት`, `ወ/ሮ`, `ዓ.ም.`), Ethiopic initialisms, and decimals.
- **Ethiopic Numeral Converter (`convertNumbers`, `ethiopicToArabicNumber`)**: Parses compound Ge'ez numerals (e.g., `፲፱፻፹፯` -> `1987`, `፪፼` -> `20000`).
- **Pipeline Additions**: Added `isNativeEnabled`, `normalizeBatch`, `wordTokenize`, `convertNumbers`, and configurable `process(text, options)` returning `{ original, normalized, tokens, filteredTokens, stems }`.
- **Expanded WASM Acceleration**: Wired `WasmTransliterator`, `WasmSentenceTokenizer`, `WasmLexicalAnalyzer`, `WasmStemmer`, and `WasmNormalizer.normalize_batch` with transparent JS fallback.
- **Configurable Stopword Affixes**: Added optional `LanguagePack.stopword_affixes` support in `removeStopwords`.

### Changed
- **Stemmer Accuracy**: Added `-a` vowel restoration for protected roots (e.g., `በአፍሪካችን` -> `አፍሪካ`, `ኢትዮጵያቸው` -> `ኢትዮጵያ`), boosting benchmark stemming accuracy from 87.35% to **95.60%**.
- **Normalizer Caching**: Cached compiled gemination `RegExp` and map flags per `LanguagePack` via `WeakMap`.
- **Indexer & Term Weighter**: Normalized text before indexing, replaced `O(N·M)` posting-list scans with `Map` accumulation, and added strict return types and zero-count/corpus guards in `weighTerms`.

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
