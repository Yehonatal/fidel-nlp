# Fidel Tools NLP Correctness Pass — Worklog

Tracking before/after metrics, unit test counts, and conformance pass/fail counts across Phases 0–10.

---

## Phase 0: Safety Net & Baseline

- **Unit tests (baseline)**:
  - Rust (`cargo test`): 11 passed, 0 failed
  - TypeScript (`@fidel-tools/core`): 44 passed, 0 failed (12 suites)
  - `@fidel-tools/lang-am`: 4 passed, 0 failed
  - `@fidel-tools/validate-pack`: 8 passed, 0 failed
  - Python (`pytest`): 15 passed, 1 skipped (`spacy` not installed)
- **Conformance baseline (67 cases per runtime path, 268 total checks across TS / WASM / PY-PURE / PY-NATIVE)**:
  - `normalize`: 3/14 passed (11 failed)
  - `transliterate`: 2/8 passed (6 failed)
  - `stem`: 2/19 passed (17 failed)
  - `lex_analyze`: 2/5 passed (3 failed)
  - `stopwords`: 0/5 passed (5 failed)
  - `tokenize`: 2/6 passed (4 failed)
  - `numbers`: 2/4 passed (2 failed)
  - `sentiment`: 3/6 passed (3 failed)
  - **Total per runtime**: 16 passed, 51 failed (TS: 16/67, WASM: 16/67, PY-PURE: 16/67, PY-NATIVE: 16/67; combined: 64 passed, 204 failed)

---

## Phase 1: Transliterator & `felig`/`sera` Maps

- **Changes**:
  - Generated `transliteration.felig.map` and `transliteration.sera.map` from a single consonant-family × 7-order table in `scripts/generate-am-pack.mjs`.
  - Fixed `ሃ/ሓ/ኃ → ha`, `ኻ → Ka`, `ዐ/ዓ/ዕ → a/I` (eliminating collision with `ኧ → e`), and labialized series collisions (`ቊ/ኰ/ጐ`).
  - Added `onUnmapped` (`"passthrough"` default, `"strip"`, `"error"`) across TS, Rust/WASM, and Python.
  - Documented non-injective homophone exceptions in `docs/limitations.md`.
- **Conformance (`transliterate`)**:
  - Before: 2/8 passed (6 failed) per runtime
  - After: **8/8 passed (0 failed)** across TS, WASM, PY-PURE, and PY-NATIVE
- **Unit tests**: Rust 11 passed, `@fidel-tools/core` 46 passed, `@fidel-tools/lang-am` 4 passed, `@fidel-tools/validate-pack` 8 passed, Python 15 passed (1 skipped).

---

## Phase 2: Normalizer

- **Changes**:
  - Generated `normalization.char_map` (39 entries covering all 7 orders of `ሐ/ኀ/ሃ→ሀ`, `ሠ→ሰ`, `ዐ/ኣ→አ`, `ፀ→ጸ`, keeping `ኸ` unmapped) and `normalization.labialized_map` (25 entries including `ጓ/ኳ/ቈ/ኰ/ጐ`) in `scripts/generate-am-pack.mjs`.
  - Made labialized expansion opt-in (`expand_labialized: false` default, `{ expandLabialized: true }` per-call override) across TS, Rust/WASM, and Python.
  - Configured gemination collapse of 3+ identical non-whitespace characters down to 1 (`gemination_threshold: 3`, `gemination_collapse_to: 1`).
  - Added idempotence and length-invariant property tests.
- **Conformance (`normalize`)**:
  - Before: 3/14 passed (11 failed) per runtime
  - After: **14/14 passed (0 failed)** across TS, WASM, PY-PURE, and PY-NATIVE (`transliterate`: 8/8 passed)
- **Unit tests**: Rust 11 passed, `@fidel-tools/core` 48 passed, `@fidel-tools/lang-am` 4 passed, `@fidel-tools/validate-pack` 8 passed, Python 15 passed (1 skipped).

---

## Phase 3: Stemmer

- **Changes**:
  - Fixed reduplication parity across TS, Rust/WASM, and Python (`XaX` + frequentative `CaCe` splicing at matched index `i >= 2`, fixing `አነበበ` and `ተስተካከለ`).
  - Added `min_single_affix_stem_length: 3` guard + `stemmer.lexicon` in `am.json`, preventing over-stripping (`አዲስ`, `አበባ`, `ከተማ`, `መኪና`, `ጊዜ`, `ዓለም`, `ሐኪም`, `በጣም`, `እንጀራ`).
  - Fixed `-a` vowel elision restoration via general lexicon/protected check (`ከተማችን→ከተማ`, `ስራችን→ስራ`).
  - Added 2-pass suffix/prefix stripping (with Pass 2 outer-preposition exclusion and consonant-final syllable-boundary guard) + `ewal`/`tWa`/`tuWa` support (`ትሄዳለች→ሄድ`, `ተናግረዋል→ናግር`, `በላሁ→በላ`, `ልጅቷ→ልጅ`).
  - Added `mode: "light"` (default) and `mode: "aggressive"` across all 3 runtimes.
  - Trimmed `protected_words` from 29 to 4 entries.
- **Conformance (`stem`)**:
  - Before: 2/19 passed (17 failed) per runtime
  - After: **19/19 passed (0 failed)** across TS, WASM, PY-PURE, and PY-NATIVE (`normalize`: 14/14, `transliterate`: 8/8)
- **Unit tests**: Rust 11 passed, `@fidel-tools/core` 49 passed, `@fidel-tools/lang-am` 4 passed, `@fidel-tools/validate-pack` 8 passed, Python 15 passed (1 skipped).

---

## Phase 4: Lexical Analyzer & Tokenizers

- **Changes**:
  - Replaced unanchored `replaceAll` abbreviation matching with token-boundary matching (allowing leading single-char prepositions `የ/በ/ከ/ለ` only when the key contains `/` or `.`) across TS, Rust/WASM, and Python (`ዓምና` and `የዓምደ ጽዮን` are no longer corrupted).
  - Added missing Ethiopic punctuation (`«`, `»`, `፧`, `፨`, `፡፡`) to `am.json` and all 3 runtimes, splitting multi-char `፡፡` without splitting on single `፡`.
  - Audited `tokenization.exceptions` in `am.json` (fixed typos `ለዶ/ር`, `ቅ/ጽ/ቤት`, `ም/ቤት`, `አ/አ`, etc.; removed `ዓም`, `ግርማ/ልምጭ`, `ፌ/ደ/አ/ወ`, `አ/ኢ`, and run-on OCR entries).
  - Added `tokenization.exceptions` quality validation in `@fidel-tools/validate-pack`.
- **Conformance (`lex_analyze`, `tokenize`)**:
  - `lex_analyze`: 2/5 → **5/5 passed (0 failed)** across TS, WASM, PY-PURE, PY-NATIVE
  - `tokenize`: 2/6 → **6/6 passed (0 failed)** across TS, WASM, PY-PURE, PY-NATIVE
- **Unit tests**: Rust 12 passed, `@fidel-tools/core` 52 passed, `@fidel-tools/lang-am` 4 passed, `@fidel-tools/validate-pack` 9 passed, Python 15 passed (1 skipped).

---

## Phase 5: Stopword Remover

- **Changes**:
  - Rebuilt `am.json` `stopwords` to 180 function words only (removed content words, entities, sentiment words, and raw suffixes).
  - Updated `stopword_remover.ts` and Python `remove_stopwords` to normalize stopwords and candidate script tokens at match time and remove the entire matched token without leaving orphaned `የ`/`ለ`/`በ`/`ከ`/`ም`/`ን` affixes.
  - Added tests verifying agreement between `removeStopwords` and `Pipeline.process` across homophone variants.
- **Conformance (`stopwords`)**:
  - Before: 0/5 passed (5 failed) per runtime
  - After: **5/5 passed (0 failed)** across TS, WASM, PY-PURE, and PY-NATIVE
- **Unit tests**: Rust 12 passed, `@fidel-tools/core` 54 passed, `@fidel-tools/lang-am` 4 passed, `@fidel-tools/validate-pack` 9 passed, Python 15 passed (1 skipped).

---

## Phase 6: Sentiment (Experimental)

- **Changes**:
  - Replaced single-token `i + 1` trailing negator check with a 3-token lookahead window (stopping on intervening polarity/intensifier tokens) across TS (`packages/core/src/sentiment.ts`) and Python (`packages/py-fidel-tools/fidel_tools/__init__.py`), so `መልካም ዜና የለም።` scores negative.
  - Added 2-token TTL decay (`negateNextTtl = 2`, `intensifierTtl = 2`) so forward negators and intensifiers expire after 2 non-polarity tokens.
  - Added conjugated negative verb handling (`አልተደሰትኩም`, `አይጠቅምም`, `አልወደድኩም`) via negative prefix + optional passive `ተ` + negative suffix stripping and 3+ consonant-skeleton matching (`felig_transliterate` stripped of vowels) before stemming.
  - Marked sentiment analysis as **Experimental** in `README.md`, `packages/core/README.md`, `packages/py-fidel-tools/README.md`, and `docs/limitations.md`.
- **Conformance (`sentiment`)**:
  - Before: 3/6 passed (3 failed) per runtime
  - After: **6/6 passed (0 failed)** across TS, WASM, PY-PURE, and PY-NATIVE
- **Unit tests**: Rust 12 passed, `@fidel-tools/core` 55 passed, `@fidel-tools/lang-am` 4 passed, `@fidel-tools/validate-pack` 9 passed, Python 15 passed (1 skipped).

---

## Phase 7: Small Fixes (`number_converter`, `indexer`, `term_weighter`)

- **Changes**:
  - Fixed stacked `፼` handling in `packages/core/src/number_converter.ts` and `packages/py-fidel-tools/fidel_tools/__init__.py` (`፩፼፼ → 100000000`, `፪፼፼ → 200000000`, `፼፼ → 100000000`, `፩፼፼፫፻ → 100000300`).
  - Updated document IDF in `packages/core/src/term_weighter.ts` and `packages/py-fidel-tools/fidel_tools/__init__.py` to smoothed IDF (`ln((N + 1) / (df + 1)) + 1`), ensuring terms appearing in every document remain non-zero (`1.0`).
  - Documented TF normalization (`freq / corpus_word_count`, using raw whitespace-split token count before stopword removal) in JSDoc/docstrings and `REVIEW_NEEDED.md`.
- **Conformance (`numbers`, full suite)**:
  - `numbers`: 2/4 → **4/4 passed (0 failed)** across TS, WASM, PY-PURE, and PY-NATIVE
  - **All 8 conformance suites**: **67/67 passed (0 failed)** per runtime (**268/268** combined across TS, WASM, PY-PURE, PY-NATIVE; up from 16/67 = 64/268 at baseline).
- **Unit tests**: Rust 12 passed, `@fidel-tools/core` 55 passed, `@fidel-tools/lang-am` 4 passed, `@fidel-tools/validate-pack` 9 passed, Python 15 passed (1 skipped).

---

## Phase 8: Rebuild Benchmarks

- **Public Corpus / License Check**:
  - Checked `UniversalDependencies/UD_Amharic-ATT` (`am_att-ud-test.conllu`, reachable HTTP 200). Its license is **CC BY-SA 4.0** (ShareAlike), whereas `fidel-tools` is MIT. Skipped copying UD_Amharic-ATT directly to keep the repository MIT-clean, and authored an original MIT-compatible benchmark suite instead.
- **Changes**:
  - Replaced synthetic concatenation in `benchmark/generate-corpus.js` with `benchmark/data/gold_stems.json` (340 real inflected Amharic words, each marked `"verified": false` for owner review) and natural Amharic sentence datasets, deterministically split into `benchmark/data/dev/` (~40%) and held-out `benchmark/data/test/` (~60%).
  - Added `benchmark/data/search_recall.json` (10 documents, 10 queries with Ethiopic homophone & morphological variants) and `benchmark/search_recall.js`.
  - Updated `benchmark/accuracy.js` to evaluate strictly on `benchmark/data/test/` and compute no-op / identity baselines + full metadata.
  - Updated `benchmark/speed.js` and `benchmark/python_speed.py` to record hardware, OS, runtime versions, warm-up iterations (`500`), and run counts (`10000 / 5000 / 1000`).
  - Updated `benchmark/run-all.js` so the headline table reports **overall** accuracy (fixing the previous `run-all.js:126` slice promotion), places slice breakdowns and baselines below, and enforces CI regression thresholds; updated `.github/workflows/test.yml` to run full unit tests, conformance on all runtimes, and `node benchmark/run-all.js`.
- **Held-Out Test Results (`benchmark/data/test/`)**:
  - **Normalizer**: **96.67%** (vs 40.00% no-op baseline; 29/30)
  - **Sentence Tokenizer**: **90.91% F1** (91.67% exact; 11/12)
  - **Light Stemmer**: **66.67%** on 201 held-out real inflected words (vs 23.38% identity baseline; Regular: 61.54%, Irregular: 33.33%, Ambiguous: 88.10%)
  - **Stopword Remover**: **100.00%** (25/25)
  - **Transliterator (Felig)**: **88.89%** injective round-trip (8/9)
  - **Word Tokenizer**: **100.00% F1** (4/4)
  - **Sentiment *(Experimental)***: **100.00% Macro F1** (18/18)
  - **Search Recall**: **10.00%** without Fidel Tools → **90.00%** with Fidel Tools (**+80.00%**)

---

## Phase 9: Site and Docs

- **Changes**:
  - Merged latest `origin/main` (`f71fbc7`, minimal editorial redesign + `fidel-nlp` branding) into `fix/nlp-correctness-pass`, preserving styling and redirection.
  - Updated `apps/web/app/(marketing)/page.tsx` and `apps/web/components/marketing-header.tsx`: removed unsupported "lossless"/"1:1 parity" claims, linked `/docs/limitations` and `/benchmarks`, updated Python label to `Rust extension (PyO3)`, marked Tigrinya/Ge'ez/Oromo (Latin Qubee) as roadmap, pointed "Get started" to `/install` (no account required), and separated `Cloud API / Sign In`.
  - Updated `apps/web/components/landing-playground.tsx`: fixed `ቤተ → ቤት`, replaced stem pills with space-separated stem output and an `Input → Stem` table.
  - Created `apps/web/app/(marketing)/install/page.tsx` (TypeScript, Python, Browser/WASM tabs, 4 recipes, troubleshooting) and `apps/web/app/(marketing)/docs/limitations/page.tsx`.
  - Updated `apps/web/app/(marketing)/benchmarks/page.tsx`: replaced homophone slice headline with overall Normalization accuracy, fixed `ቤተ → ቤት` and PyO3 label, added Search Recall & Methodology/Hardware/Scripts cards.
  - Updated `README.md` and `packages/py-fidel-tools/README.md` quickstart expected outputs, added `scripts/verify-quickstart.mjs` and `scripts/verify-quickstart.py`, and wired them into `.github/workflows/test.yml`.
- **Verification**:
  - `node scripts/verify-quickstart.mjs`: passed
  - `packages/py-fidel-tools/.venv/bin/python scripts/verify-quickstart.py`: passed
  - `pnpm --filter @fidel-tools/web build`: passed (28/28 static pages)

---

## Phase 10: Release `0.4.0` & Final Gate

- **Changes**:
  - Bumped versions consistently to `0.4.0` across root `package.json`, `packages/*/package.json`, `apps/*/package.json`, `packages/core-native/Cargo.toml`, `packages/py-fidel-tools/pyproject.toml`, `packages/lang-am/am.json`, `packages/py-fidel-tools/fidel_tools/lang_am/am.json`, `README.md`, and `apps/web/app/(marketing)/page.tsx` (`changelog/page.tsx`, `packages/page.tsx`). Note: no MCP server package exists in this repository.
  - Rebuilt WASM (`@fidel-tools/core-native@0.4.0`), PyO3 (`fidel-tools@0.4.0` via `maturin develop --release`), and all TypeScript/Next.js packages (`pnpm build`).
  - Updated `CHANGELOG.md`, `packages/core/CHANGELOG.md`, `packages/lang-am/CHANGELOG.md`, `packages/validate-pack/CHANGELOG.md`, and `apps/web/app/(marketing)/changelog/page.tsx`.
  - Polished `apps/web/app/(marketing)/install/page.tsx`, `apps/web/app/(marketing)/docs/limitations/page.tsx`, and `apps/web/app/(marketing)/benchmarks/page.tsx` to match the sticky-left-rail, hairline-divided editorial design with zero card boxes.
- **Final Gate**:
  - `make test-all`: Rust `12 passed`, `@fidel-tools/validate-pack` `9 passed`, `@fidel-tools/core` `55 passed` (12 suites), `@fidel-tools/lang-am` `4 passed`, Python pytest `15 passed, 1 skipped` (optional spaCy), Conformance **67/67 passed (0 failed)** across TS, WASM, PY-PURE, and PY-NATIVE (**268/268 total**, up from **64/268** at Phase 0 baseline).
  - `node benchmark/run-all.js`: passed all regression gates.
  - `node scripts/verify-quickstart.mjs` & `packages/py-fidel-tools/.venv/bin/python scripts/verify-quickstart.py`: passed.
  - `pnpm build`: passed (28/28 Next.js routes).










