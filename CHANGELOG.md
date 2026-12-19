# Changelog

Fidel NLP uses package-specific changelogs and a cross-runtime conformance suite (`conformance/`) to track releases.

## [0.4.6] - 2026-12-19 — Security Hardening, Cross-Runtime Parity & Packaging Fixes

### Fixed & Improved
- **NLP Core & Cross-Runtime Parity (`@fidel-tools/core`, `@fidel-tools/core-native`, `fidel-tools`)**:
  - Excluded Ethiopic punctuation/numerals (`U+1360..U+137F`) from stopword token scans so stopwords adjacent to `።`, `፣`, `፡`, `፧`, `፨` are removed reliably in TS and Python.
  - Aligned default `sentence_boundaries`, preposition + dotted abbreviation protection, `፧`/`፨` initialism lookahead in Rust, multi-dot version protection (`(?<=\d)\.(?=\d)`), backslash preservation in `LexicalAnalyzer`, `indexQuery("")` (`corpus_size: 0`), `JsError::new` in WASM transliterator, invalid `onUnmapped` validation in TS, Rust `Normalizer` `HashMap<char, String>` & `default_expand_labialized: false`, Unicode scalar iteration with `u` flag in TS normalizer, and escaped `-`/empty-boundary filtering in TS tokenizers.
  - Added `Pipeline.dispose()`, `Pipeline.ethiopicToArabicNumber()`, fixed `isNativeEnabled` and `stem(word, {})`, added `from __future__ import annotations` and bounded identity-checked LRU caching (`_IdentityLRUCache`) in Python, and fixed/exported `get_spacy_tokenizer`.
- **Language Pack & Validator (`@fidel-tools/lang-am`, `@fidel-tools/validate-pack`)**:
  - Fixed `fixPack` cycle handling, multi-hop chain flattening, and `stemmer.lexicon` deduplication; enforced positive numeral mappings; reported `--fix --json` write errors; bumped `am.json` `meta.version` to `0.4.6` (synced to Python).
- **Packaging & CI**:
  - Added `"types"` to `@fidel-tools/core-native` `exports["."]` and trimmed redundant files from published `core-native` and `lang-am` packages; untracked compiled `.abi3.so` from git; deduplicated `keywords`; fixed `pnpm-workspace.yaml`, `lefthook.yml`, `Makefile`, root `dev`/`build` scripts, `biome.json`, and GitHub CI workflow.
- **API, DB, Web & Lab Security/Reliability**:
  - Sanitized `apps/api/.env.example`, hardened `apps/api` auth/JWT/quota/rate-limiting/CORS/body-limit/usage-logging/Dockerfile (`.dockerignore`), synced `@fidel-tools/db` schema + migration `0001_sync_schema.sql`, guarded destructive migration scripts, added `apps/api` unit tests (7 tests), locked down `apps/lab` routes & `AuthGateProvider`, fixed `apps/lab` search scoring & `?expand=` bounds, and fixed `apps/web` API key revocation, settings error handling, sign-up redirect, `/api/v1/normalize` contract, and docs defaults.
- **Conformance**: Expanded `conformance/*.json` to 83 cases per runtime (332/332 checks passing across TS, WASM, Python pure, and Python PyO3).

## [0.4.5] - 2026-12-14 — Stemmer Accuracy, Playground & Benchmarks Polish

### Fixed & Improved
- **Stemmer (`@fidel-tools/core`, `@fidel-tools/core-native`, `fidel-tools`)**: Added guarded `-አት` plural suffix handling (`ዓመታት → አመት`, `መንግስታት → መንግስት` without over-stemming `እናት`/`አባት`/`እሳት`) and light-mode outer-preposition (`የ`/`በ`/`ከ`/`ለ`) lexicon lookup before prefix stripping (`የተጨማሪ → ተጨማሪ`, `ከሃያ → ሀያ`, `በመስሪያ → መስሪያ`).
- **Amharic Pack (`@fidel-tools/lang-am`)**: Added `"ኣት"` suffix and expanded `stemmer.lexicon` with high-frequency roots (`አመት`, `በፊት`, `ፊት`, `መስሪያ`, `ተጨማሪ`, `እንስሳ`) and cardinal numerals (`አንድ`–`ሺህ`, including `ሀያ`); synchronized `am.json` into Python bindings and bumped `meta.version` to `0.4.5`.
- **Conformance & Benchmarks**: Expanded `conformance/stem.json` to 27 stem cases (75 total per runtime, 300/300 checks passing across TypeScript, WASM, Python pure, and Python PyO3); held-out test-split stemming accuracy improved to `67.16%`.
- **Web & Docs**: Fixed playground demo tokenization/stemming, added accuracy & search recall metrics alongside speed on the landing page, clarified Optional Hosted Cloud API positioning, added a "Why Not Regex or Ad-Hoc Scripts" comparison, and linked an Amharic news search indexing recipe (`/install#amharic-news-search`).

## [0.4.0] - 2026-12-09 — Correctness & Cross-Runtime Parity Pass

### Fixed
- **Transliterator (`felig` & `sera`)**: Fixed `ሃ/ሓ/ኃ → ha` (was `he`), `ኻ → Ka`, `ዐ/ዓ/ዕ → a/I` (eliminated `ኧ` collision), labialized `ቊ/ኰ/ጐ`, and added `onUnmapped` (`"passthrough"` default, `"strip"`, `"error"`).
- **Normalizer**: Rebuilt 39-entry `char_map` across all 7 orders (`ሐ/ኀ/ሃ → ሀ`, `ሠ → ሰ`, `ዐ/ኣ → አ`, `ፀ → ጸ`, `ኸ` unmapped), made `labialized_map` opt-in (`expand_labialized: false` default), and collapsed 3+ repeated characters to 1 (`gemination_collapse_to: 1`).
- **Stemmer**: Fixed TS/Rust/Python reduplication parity (`XaX` + `CaCe` at matched index `i >= 2`), added single-affix root length guard (`min_single_affix_stem_length: 3`) + `lexicon`, fixed `-a` vowel elision (`ከተማችን → ከተማ`, `ስራችን → ስራ`), added 2-pass multi-affix stripping (`ትሄዳለች → ሄድ`, `ተናግረዋል → ናግር`, `በላሁ → በላ`) and `mode: "light" | "aggressive"`.
- **Lexical Analyzer & Tokenizers**: Replaced unanchored `replaceAll` with token-boundary matching (`ዓምና` and `የዓምደ ጽዮን` preserved), added `« »`, `፧`, `፨`, `፡፡`, and audited `tokenization.exceptions`.
- **Stopword Remover**: Rebuilt `am.json` `stopwords` to 180 function words only, normalized at match time, and removed whole matched tokens without leaving orphaned `የ/ለ/በ/ከ` affixes.
- **Sentiment *(Experimental)***: Added 3-token trailing negation window, 2-token TTL decay, and conjugated negative verb stripping + consonant-skeleton matching (`አልተደሰትኩም`, `አይጠቅምም`).
- **Numerals & TF-IDF**: Added stacked `፼` handling (`፩፼፼ → 100000000`) and smoothed IDF (`ln((N + 1) / (df + 1)) + 1`).
- **Benchmarks & Docs**: Replaced synthetic concatenation with 340 real inflected words (`gold_stems.json`), held-out `dev/` vs `test/` split, search recall benchmark, `/install`, `/docs/limitations`, and quickstart CI verification.

### Known Remaining Limitations
- Homophones (`ሀ/ሐ/ኀ`, `ሰ/ሠ`, `አ/ኣ/ዐ/ዓ`, `ጸ/ፀ`) are non-injective in ASCII transliteration (documented in `docs/limitations.md`).
- Sentiment analysis remains **experimental** pending large annotated corpus evaluation.
- Irregular Ge'ez broken plurals and complex templatic verbs remain out of scope for the light rule stemmer.

### Package Changelogs
*   [`@fidel-tools/core` Changelog](./packages/core/CHANGELOG.md)
*   [`@fidel-tools/lang-am` Changelog](./packages/lang-am/CHANGELOG.md)
*   [`@fidel-tools/validate-pack` Changelog](./packages/validate-pack/CHANGELOG.md)
