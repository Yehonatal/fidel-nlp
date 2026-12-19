"use client";

import { ArrowUpRight } from "lucide-react";

interface ReleaseItem {
  version: string;
  date: string;
  packages: string[];
  features: string[];
  fixes: string[];
}

export default function ChangelogPage() {
  const releases: ReleaseItem[] = [
    {
      version: "v0.4.6",
      date: "December 19, 2026",
      packages: [
        "@fidel-tools/core",
        "@fidel-tools/core-native",
        "@fidel-tools/lang-am",
        "@fidel-tools/validate-pack",
        "fidel-tools",
        "@fidel-tools/api",
        "@fidel-tools/web",
        "@fidel-tools/lab",
      ],
      features: [
        "Added Pipeline.dispose() for releasing WASM instances and Pipeline.ethiopicToArabicNumber() across TypeScript and Python.",
        "Expanded cross-runtime conformance suite to 83 cases per runtime (332/332 checks passing across TypeScript, WASM, Python pure, and Python PyO3).",
        "Added unit test suite for @fidel-tools/api, root .dockerignore, and hardened Dockerfile (node:22-alpine, non-root user, HEALTHCHECK).",
      ],
      fixes: [
        'Stopwords & Tokenizers: excluded Ethiopic punctuation/numerals (U+1360..U+137F) from stopword scans so words adjacent to ።/፣/፡/፧/፨ are removed reliably; aligned preposition + dotted abbreviation protection, multi-dot version protection (1.2.3), ፧/፨ initialism lookahead in Rust, backslash preservation in LexicalAnalyzer, and indexQuery("") (corpus_size: 0).',
        "Transliterator, Normalizer & Python: validated onUnmapped modes in TS and returned real JS Errors from WASM; stored HashMap<char, String> with opt-in labialized default in Rust Normalizer; added Python 3.8/3.9 annotations, bounded identity-checked LRU caching, and exported get_spacy_tokenizer.",
        "Validator & Packaging: fixed fixPack cycle/multi-hop chain handling and stemmer.lexicon dedup, enforced positive numeral mappings, added types to @fidel-tools/core-native exports, trimmed duplicate am.json from published lang-am files, and untracked the compiled .abi3.so binary.",
        "API, DB, Web & Lab: hardened auth/JWT/quota/rate-limiting/CORS/body-limit/usage-logging, synced @fidel-tools/db schema with migration 0001_sync_schema.sql, locked down Lab API routes and AuthGateProvider, fixed Lab search TF-IDF scoring, and fixed Web key revocation, settings error handling, sign-up redirect, /api/v1/normalize contract, and docs defaults.",
      ],
    },
    {
      version: "v0.4.5",
      date: "December 14, 2026",
      packages: [
        "@fidel-tools/core",
        "@fidel-tools/core-native",
        "@fidel-tools/lang-am",
        "@fidel-tools/validate-pack",
        "fidel-tools",
        "@fidel-tools/api",
        "@fidel-tools/web",
      ],
      features: [
        "Expanded conformance/stem.json to 27 stem cases (75 total per runtime, 300/300 checks passing across TypeScript, WASM, Python pure, and Python PyO3).",
        'Added accuracy & search recall metrics alongside throughput on the landing page, a "Why Not Regex or Ad-Hoc Scripts" comparison, Optional Hosted Cloud API positioning, and an Amharic news search indexing recipe (/install#amharic-news-search).',
      ],
      fixes: [
        "Stemmer: added guarded -አት plural suffix handling (ዓመታት → አመት, መንግስታት → መንግስት without over-stemming እናት/አባት/እሳት) and light-mode outer-preposition (የ/በ/ከ/ለ) lexicon lookup before prefix stripping (የተጨማሪ → ተጨማሪ, ከሃያ → ሀያ, በመስሪያ → መስሪያ).",
        'Amharic Pack: added "ኣት" suffix and expanded stemmer.lexicon with high-frequency roots and Amharic cardinal numerals (አንድ–ሺህ); held-out test-split stemming accuracy improved to 67.16%.',
        "Playground & Benchmarks: fixed stray space and typo in the default Amharic demo sentence and updated the Benchmarks dataset disclaimer.",
      ],
    },
    {
      version: "v0.4.0",
      date: "December 09, 2026",
      packages: [
        "@fidel-tools/core",
        "@fidel-tools/core-native",
        "@fidel-tools/lang-am",
        "@fidel-tools/validate-pack",
        "fidel-tools",
        "@fidel-tools/api",
        "@fidel-tools/web",
      ],
      features: [
        "Added 67-case cross-runtime conformance suite (conformance/) verifying parity across TypeScript, Rust/WASM, Python pure, and Python PyO3 (268/268 checks passing, up from 64/268 at baseline).",
        "Rebuilt benchmarks with 340 real inflected Amharic words (benchmark/data/gold_stems.json), held-out dev/test split, no-op/identity baselines, and a Search Recall benchmark (+80.0% recall gain).",
        "Added /install (TypeScript, Python, Browser/WASM tabs, recipes, troubleshooting) and /docs/limitations pages, plus CI quickstart verification.",
      ],
      fixes: [
        "Transliterator: fixed ሃ/ሓ/ኃ → ha, ኻ → Ka, ዐ/ዓ/ዕ → a/I, labialized ቊ/ኰ/ጐ, and added onUnmapped passthrough default.",
        "Normalizer: rebuilt 39-entry 7-order char_map, made labialized expansion opt-in (default off), and collapsed 3+ repeated characters to 1.",
        "Stemmer: fixed TS/Rust/Python reduplication parity, added 3-char root guard + lexicon, fixed -a vowel elision (ከተማችን → ከተማ), added 2-pass multi-affix stripping and light/aggressive modes.",
        "Lexical Analyzer & Stopwords: token-boundary exception matching (ዓምና/የዓምደ ጽዮን preserved), added « » ፧ ፨ ፡፡, rebuilt stopwords to 180 function words without orphaned affixes.",
        "Sentiment (Experimental), Numerals & TF-IDF: added 3-token trailing negation window, 2-token TTL decay, conjugated negatives, stacked ፼ (፩፼፼ → 100000000), and smoothed IDF.",
      ],
    },
    {
      version: "v0.3.0",
      date: "December 05, 2026",
      packages: [
        "@fidel-tools/core",
        "@fidel-tools/core-native",
        "@fidel-tools/lang-am",
        "@fidel-tools/validate-pack",
        "fidel-tools",
        "@fidel-tools/api",
        "@fidel-tools/web",
      ],
      features: [
        "Added schema-driven sentiment analysis (analyzeSentiment & Pipeline.analyzeSentiment) across @fidel-tools/core and fidel-tools (Python), backed by an Amharic lexicon, negators, morphological negation prefixes, and intensifiers in @fidel-tools/lang-am.",
        "Added strict sentiment schema validation (positive_words, negative_words, intensifiers, negators, negation_prefixes, neutral_threshold) in @fidel-tools/validate-pack.",
        "Wired live benchmark evaluation for Word Tokenizer (100.00% Token F1) and Sentiment Analysis (96.66% Macro F1 on the 30-sentence starter suite), reducing remaining roadmap gaps to POS Tagger and NER.",
        "Removed remaining hardcoded Amharic labialization and base-Fidel Unicode assumptions across TS, Rust/WASM, and Python so every rule reads directly from the JSON language pack.",
      ],
      fixes: [
        "Excluded stopwords and sub-2-character stems from stemmed sentiment lexicon lookups to prevent false-positive collisions (e.g. ወደደ → ወደ).",
        "Checked morphological negation prefixes (አል-, አይ-, አት-) prior to stemming and stripped trailing suffixes against exact lexicon entries.",
      ],
    },
    {
      version: "v0.2.0",
      date: "December 05, 2026",
      packages: [
        "@fidel-tools/core",
        "@fidel-tools/core-native",
        "@fidel-tools/lang-am",
        "@fidel-tools/validate-pack",
        "fidel-tools",
        "@fidel-tools/api",
        "@fidel-tools/web",
      ],
      features: [
        "Expanded @fidel-tools/core-native (Rust WASM & PyO3) from Normalizer-only to 5 native engines: Normalizer (with normalizeBatch), Transliterator, SentenceTokenizer, LexicalAnalyzer, and Stemmer.",
        "Added wordTokenize(), compound Ethiopic numeral conversion (convertNumbers / ethiopicToArabicNumber), Pipeline.process(), and configurable stopword_affixes in @fidel-tools/core.",
        "Fixed -a vowel elision on protected Amharic roots and expanded lang-am protected_words to 29 roots (with ፼: 10000 numeral support), lifting Light Stemmer accuracy from 87.35% to 95.60% (World-Class).",
        "Upgraded @fidel-tools/validate-pack with full LanguagePack schema validation, self-mapping & multi-hop chain checks, --strict/--pedantic/--json CLI flags, and immutable fixPack().",
      ],
      fixes: [
        "Replaced randomized Rust HashMap iteration in Transliterator reverse lookup with deterministic BTreeMap Unicode order for 100% JS/WASM/Python parity.",
        "Normalized text prior to document/query indexing and replaced O(N·M) posting-list scans with O(1) Map accumulation plus zero-corpus/zero-count TF-IDF guards.",
        "Cached normalizer RegExp instances per LanguagePack via WeakMap and added unit test suites across validate-pack, lang-am, core, core-native, and py-fidel-tools.",
      ],
    },
    {
      version: "v0.1.10",
      date: "November 28, 2026",
      packages: [
        "@fidel-tools/core",
        "@fidel-tools/core-native",
        "@fidel-tools/lang-am",
        "fidel-tools",
        "@fidel-tools/web",
        "@fidel-tools/lab",
        "@fidel-tools/api",
      ],
      features: [
        "Improved Amharic light stemmer with protected lexeme guards, normalized affix matching, and minimum root-length preservation (boosting accuracy from 32.10% to 87.35%).",
        "Fixed sentence boundary rules around Ethiopic word separators (፡) and protected abbreviations, reaching 100.00% Boundary F1 across all 2,000 benchmark cases.",
        "Expanded Amharic language pack normalization and abbreviation coverage with full 1:1 parity across TypeScript, Rust WASM, and Python PyO3 bindings (up to 1.47x WASM speedup vs JS on large documents).",
        "Streamlined Fidel Lab to the academic developer workspace, removed the under-development banner, and refreshed dynamic benchmark & API security hardening.",
      ],
      fixes: [
        "Prevented false sentence segmentation on hulet neteb (፡) and abbreviation periods across mixed Ethiopic corpora.",
        "Guarded short and irregular roots from over-stripping prefixes/suffixes (e.g., በላ, ከፈለ) and added unit tests across JS/WASM and Python.",
        "Updated automated release CI to skip already-published npm and PyPI versions cleanly while publishing cross-platform Python wheels.",
      ],
    },
    {
      version: "v0.1.7",
      date: "July 01, 2026",
      packages: ["@fidel-tools/core", "@fidel-tools/core-native"],
      features: [
        "Ported the lexical normalizer hot path to Rust compiled to WebAssembly under @fidel-tools/core-native, inlining the WASM binary as base64 for zero-dependency loading.",
        "Integrated the WASM normalizer into @fidel-tools/core with a silent runtime fallback to the pure JS normalizer if WASM compilation fails.",
        "Created a multi-scale benchmarking suite to measure speedup: WASM achieves a 1.28x speedup on medium paragraphs (~150 chars), while JIT-optimized JS remains faster on short queries due to WASM boundary crossing overhead.",
      ],
      fixes: [
        "Resolved the import.meta.url SyntaxError inside CommonJS environments (like Jest) by replacing imports with context-safe references in the build pipeline.",
        "Resolved WASM deprecation warning by updating initSync arguments to pass an object wrapper.",
      ],
    },
    {
      version: "v0.1.6",
      date: "June 15, 2026",
      packages: ["@fidel-tools/core", "@fidel-tools/lang-am", "@fidel-tools/web"],
      features: [
        "Consolidated single Next.js monorepo workspace for landing page and developer cloud console under @fidel-tools/web.",
        "Refactored Amharic lexical exception mappings to O(1) matching checks.",
        "Created an interactive playground runner in the client layout, enabling dynamic sandbox testing for stemming and ASCII SERA transliteration.",
      ],
      fixes: [
        "Removed a syntax error in packages/core/src/lexical_analyzer.ts causing workspace build breaks.",
        "Fixed Next.js 16 Turbopack build failure on client-side import references of fs module by routing aliases to empty-stub module.",
        "Standardized workspace config scripts for pnpm workspaces compilation flow.",
      ],
    },
    {
      version: "v0.1.5",
      date: "June 12, 2026",
      packages: ["@fidel-tools/validate-pack"],
      features: [
        "Introduced @fidel-tools/validate-pack automated JSON language rules schema checker.",
        "Added --fix CLI flag inside validation engine to automatically auto-deduplicate rules lists and fix cycles.",
      ],
      fixes: [
        "Fixed circular mapping cycle check algorithm that incorrectly flagged bi-directional equivalent maps as cyclic loops.",
        "Aligned stopwords schema lint check to ensure protected word arrays are not accidentally added.",
      ],
    },
    {
      version: "v0.1.0",
      date: "June 01, 2026",
      packages: ["@fidel-tools/core", "@fidel-tools/lang-am", "@fidel-tools/api", "fidel-tools"],
      features: [
        "Initial release of Amharic morphological stemmer (rule-based prefix and suffix stripper).",
        "Implemented Ge'ez ASCII SERA transliterator for loss-free bi-directional script representation.",
        "Published Hono-based API server with endpoints for tokenizing, normalizing, and stemming Amharic corpora.",
      ],
      fixes: ["Resolved initial base rule testing overlaps in language rules dictionary."],
    },
  ];

  return (
    <main className="w-full max-w-5xl mx-auto px-6 sm:px-10 py-16 md:py-24 flex-grow">
      <div className="flex flex-col lg:flex-row gap-12 lg:gap-16">
        <div className="lg:w-[32%] lg:sticky lg:top-24 h-fit space-y-6">
          <div className="space-y-4">
            <span className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
              Changelog
            </span>
            <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5] leading-tight">
              All changes, fixes, and updates.
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              Every release shipped to the Fidel NLP monorepo packages, compiled and documented
              straight from our version control commits.
            </p>
          </div>

          <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-2 text-xs font-mono text-[#9a9a94] dark:text-[#52525b]">
            <div>
              Latest: <span className="text-[#111110] dark:text-[#f4f4f5]">v0.4.6</span>
            </div>
            <div>
              Repo:{" "}
              <a
                href="https://github.com/Yehonatal/fidel-nlp"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] inline-flex items-center gap-0.5 transition-colors"
              >
                <span>Yehonatal/fidel-nlp</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        <div className="lg:w-[68%] border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09]">
          {releases.map((release) => (
            <article key={release.version} className="py-10 first:pt-8 last:pb-8 space-y-6">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
                    {release.version}
                  </h2>
                  <span className="text-xs font-mono text-[#9a9a94] dark:text-[#52525b]">
                    {release.date}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] leading-relaxed">
                  {release.packages.join(" · ")}
                </p>
              </div>

              {release.features.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                    Added
                  </h3>
                  <ul className="space-y-2">
                    {release.features.map((feat, idx) => (
                      <li
                        key={idx}
                        className="text-[13px] text-[#666661] dark:text-[#8e8e93] flex items-baseline gap-2.5 leading-relaxed"
                      >
                        <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {release.fixes.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em]">
                    Fixed
                  </h3>
                  <ul className="space-y-2">
                    {release.fixes.map((fix, idx) => (
                      <li
                        key={idx}
                        className="text-[13px] text-[#666661] dark:text-[#8e8e93] flex items-baseline gap-2.5 leading-relaxed"
                      >
                        <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                        <span>{fix}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
