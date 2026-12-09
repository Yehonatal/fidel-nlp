"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface PackageInfo {
  name: string;
  lang: "TypeScript" | "Python" | "JSON Schema";
  installCmd: string;
  description: string;
  features: string[];
  codeExample: string;
}

export default function PackagesPage() {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const packages: PackageInfo[] = [
    {
      name: "@fidel-tools/core",
      lang: "TypeScript",
      installCmd: "npm install @fidel-tools/core",
      description:
        "The core rule-based processing engine. Includes word & sentence tokenization, Ethiopic numeral conversion, configurable stopword filters, O(1) term indexing (TF-IDF), and 95.60%-accurate light stemming.",
      features: [
        "Word tokenizer (wordTokenize) & Ethiopic numeral parser (convertNumbers)",
        "End-to-end Pipeline.process() & normalizeBatch() WASM acceleration",
        "95.60% light stemmer with -a vowel restoration & protected roots",
        "Configurable stopword affixes & guarded TF-IDF term weighting",
      ],
      codeExample: `import { Pipeline } from '@fidel-tools/core';
import amPack from '@fidel-tools/lang-am';

const nlp = new Pipeline(amPack);
const result = nlp.process('ሐኪም ኀይሉ እና ፳፫ ልጆቻቸውን', { convertNumbers: true });
// -> stems: ['ሃኪ', 'ሃይል', '23', 'ልጅ']`,
    },
    {
      name: "@fidel-tools/core-native",
      lang: "TypeScript",
      installCmd: "npm install @fidel-tools/core-native",
      description:
        "High-performance native core pre-processing module. Houses 5 Rust NLP engines compiled to WebAssembly with zero-dependency base64 inline loading.",
      features: [
        "WasmNormalizer (with normalize_batch) & WasmTransliterator",
        "WasmSentenceTokenizer, WasmLexicalAnalyzer & WasmStemmer",
        "Base64-inlined WASM for universal compatibility (Edge, Node, Web)",
        "Deterministic BTreeMap lookup with dual ESM & CommonJS bundles",
      ],
      codeExample: `import { initCoreNative, WasmNormalizer, WasmStemmer } from '@fidel-tools/core-native';

initCoreNative();

const normalizer = new WasmNormalizer(charMap, labializedMap, 2);
const batch = normalizer.normalize_batch(['ሐኪም ኀይሉ', 'በልቷል']);
// -> ['ሃኪም ሃይሉ', 'በልቱዋል']`,
    },
    {
      name: "@fidel-tools/lang-am",
      lang: "TypeScript",
      installCmd: "npm install @fidel-tools/lang-am",
      description:
        "The comprehensive Amharic language pack. Outlines 7-order character mapping tables, opt-in labialized expansions, curated abbreviation expansions, 180 function-word stopwords, Ethiopic numerals (1–10,000), and stemming rules.",
      features: [
        "180 function-word Amharic stopwords & audited abbreviation expansions",
        "4 curated protected_words + 52-word lexicon with zero stopword overlap",
        "Complete Ethiopic-to-Arabic numeral table including ፼ (10,000)",
        "Cycle-free normalization maps & Felig/SERA transliteration tables",
      ],
      codeExample: `import amPack from '@fidel-tools/lang-am';

console.log(amPack.numbers.ethiopic_to_arabic['፼']); // -> '10000'
console.log(amPack.stemmer.protected_words.length); // -> 4
console.log(amPack.normalization.char_map['ሐ']); // -> 'ሀ'`,
    },
    {
      name: "fidel-tools",
      lang: "Python",
      installCmd: "pip install fidel-tools",
      description:
        "Native Python bindings powered by the 5-engine Rust PyO3 core with bundled Amharic rules. Optimized for ML pipelines using PyTorch, HuggingFace, or spaCy.",
      features: [
        "All 5 native Rust engines via PyO3 (up to 2.54x faster than JS)",
        "Includes word_tokenize, convert_numbers & normalize_batch",
        "Conformance-tested parity with TypeScript & WASM SDKs (snake_case & camelCase)",
        "Drop-in spaCy tokenizer wrapper & Python >= 3.8 wheels",
      ],
      codeExample: `from fidel_tools import Pipeline, get_amharic_pack

nlp = Pipeline(get_amharic_pack())
print(nlp.stem("በአፍሪካችን"))        # -> "አፍሪካ"
print(nlp.convert_numbers("፲፱፻፹፯")) # -> "1987"`,
    },
    {
      name: "@fidel-tools/validate-pack",
      lang: "TypeScript",
      installCmd: "pnpm add -g @fidel-tools/validate-pack",
      description:
        "Linting, validation, and immutable auto-fixing CLI for verifying schema correctness, cycles, multi-hop chains, and linguistic consistency of language packs.",
      features: [
        "Full LanguagePack schema check (including numbers, sentiment & ner)",
        "Detects cycles, self-mappings & multi-hop char_map chains",
        "--strict, --pedantic, and --json CI modes with multi-file support",
        "Immutable fixPack() (--fix) resolves duplicates, chains & overlaps",
      ],
      codeExample: `# Strict CI validation with JSON report
validate-pack --strict --json ./my-custom-pack.json

# Include pedantic lints & auto-fix issues
validate-pack --pedantic --fix ./my-custom-pack.json`,
    },
    {
      name: "@fidel-tools/db",
      lang: "TypeScript",
      installCmd: "pnpm workspace add @fidel-tools/db",
      description:
        "Monorepo database connector package. Houses relational schema configurations, migration scripts, and telemetry adapters using Drizzle ORM and Neon Postgres client.",
      features: [
        "Declarative relational schema for user authentication",
        "Drizzle migration runner configuration templates",
        "High-performance telemetry usage logs queries",
        "Drizzle pool client adapter configuration",
      ],
      codeExample: `import { db, schema } from '@fidel-tools/db';
import { eq } from 'drizzle-orm';

const activeUser = await db.query.users.findFirst({
  where: eq(schema.users.id, userId)
});`,
    },
  ];

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  return (
    <main className="w-full max-w-5xl mx-auto px-6 sm:px-10 py-16 md:py-24 flex-grow">
      <div className="flex flex-col lg:flex-row gap-12 lg:gap-16">
        <div className="lg:w-[32%] lg:sticky lg:top-24 h-fit space-y-4">
          <span className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] uppercase tracking-[0.08em] block">
            Packages
          </span>
          <h1 className="text-3xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5] leading-tight">
            Modular SDKs &amp; Tooling
          </h1>
          <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
            Fidel NLP is built as a series of modular packages. Install what you need locally,
            validate custom configurations, or query managed cloud telemetry.
          </p>
        </div>

        <div className="lg:w-[68%] border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09]">
          {packages.map((pkg, i) => (
            <section key={pkg.name} className="py-10 first:pt-8 last:pb-8 space-y-6">
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="text-base font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
                    {pkg.name}
                  </h2>
                  <span className="text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b] shrink-0">
                    {pkg.lang}
                  </span>
                </div>
                <p className="text-[13px] leading-[1.65] text-[#666661] dark:text-[#8e8e93]">
                  {pkg.description}
                </p>
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
                {pkg.features.map((feat, idx) => (
                  <li
                    key={idx}
                    className="flex items-baseline gap-2 text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed"
                  >
                    <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between border-y border-black/[0.08] dark:border-white/[0.08] py-2.5 text-xs font-mono text-[#111110] dark:text-[#f4f4f5]">
                  <span className="truncate pr-4">$ {pkg.installCmd}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(pkg.installCmd, i * 2)}
                    className="text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer shrink-0"
                    aria-label={`Copy install command for ${pkg.name}`}
                  >
                    {copiedIndex === i * 2 ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="relative pt-2">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(pkg.codeExample, i * 2 + 1)}
                    className="absolute top-2 right-0 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
                    aria-label={`Copy usage example for ${pkg.name}`}
                  >
                    {copiedIndex === i * 2 + 1 ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <pre className="text-xs font-mono text-[#666661] dark:text-[#a1a1aa] overflow-x-auto leading-[1.7] pr-8">
                    <code>{pkg.codeExample}</code>
                  </pre>
                </div>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
