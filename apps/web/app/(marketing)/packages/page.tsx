"use client";

import { useState } from "react";
import { Check, Copy, Code, Terminal } from "lucide-react";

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
        "The comprehensive Amharic language pack. Outlines character mapping tables, labialized vowel expansions, 578 abbreviation expansions, 435 stopwords, Ethiopic numerals (1–10,000), and stemming rules.",
      features: [
        "435 Amharic stopwords & 578 abbreviation expansions",
        "29 curated protected_words with zero stopword overlap",
        "Complete Ethiopic-to-Arabic numeral table including ፼ (10,000)",
        "Cycle-free normalization maps & Felig/SERA transliteration tables",
      ],
      codeExample: `import amPack from '@fidel-tools/lang-am';

console.log(amPack.numbers.ethiopic_to_arabic['፼']); // -> '10000'
console.log(amPack.stemmer.protected_words.length); // -> 29
console.log(amPack.normalization.char_map['ሐ']); // -> 'ሃ'`,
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
        "1:1 parity with TypeScript & WASM SDKs (snake_case & camelCase)",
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
    <main className="w-full max-w-7xl mx-auto px-6 py-12 md:py-20 flex-grow transition-colors duration-300">
      <div className="flex flex-col lg:flex-row gap-12 lg:gap-16">
        {/* Left Column (Sticky Title & Subtitle) */}
        <div className="lg:w-[35%] lg:sticky lg:top-24 h-fit space-y-4">
          <span className="text-[10px] font-bold font-mono text-zinc-500 uppercase tracking-widest block">
            01 / MONOREPO PACKAGES
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white leading-none font-sans">
            Modular SDKs &amp; Tooling
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-zinc-400 leading-relaxed max-w-sm">
            Fidel Tools is built as a series of modular packages. Install what you need locally,
            validate custom configurations, or query managed cloud telemetry.
          </p>
        </div>

        {/* Right Column (List of packages with Code Boxes) */}
        <div className="lg:w-[65%] space-y-12">
          {packages.map((pkg, i) => (
            <div
              key={pkg.name}
              className="border border-slate-200 dark:border-zinc-900 bg-white dark:bg-[#070709] rounded-lg overflow-hidden shadow-sm dark:shadow-xl flex flex-col font-sans p-6 space-y-6 transition-colors duration-300"
            >
              {/* Package Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-900 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-zinc-900 dark:text-white font-mono">
                      {pkg.name}
                    </h2>
                    <span className="text-[9px] font-bold font-mono tracking-wider uppercase px-2 py-0.5 rounded bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 transition-colors">
                      {pkg.lang}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 font-semibold mt-1 max-w-xl">
                    {pkg.description}
                  </p>
                </div>
              </div>

              {/* Package Features List */}
              <div className="space-y-2.5">
                <h4 className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-wider">
                  Key Capabilities
                </h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  {pkg.features.map((feat, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-300"
                    >
                      <Check className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Package Installation & Snippet */}
              <div className="space-y-3 pt-2">
                {/* Installation Command */}
                <div className="flex items-center justify-between bg-zinc-50 dark:bg-black/40 border border-slate-200 dark:border-zinc-900 px-3 py-2 rounded text-xs font-mono text-slate-700 dark:text-zinc-300 transition-colors">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" />
                    <span>{pkg.installCmd}</span>
                  </div>
                  <button
                    onClick={() => copyToClipboard(pkg.installCmd, i * 2)}
                    className="text-zinc-400 hover:text-zinc-900 dark:text-zinc-500 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    {copiedIndex === i * 2 ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Code Block Container */}
                <div className="border border-slate-200 dark:border-zinc-900 bg-[#fbfbfb] dark:bg-black/60 rounded overflow-hidden transition-colors">
                  <div className="bg-zinc-50 dark:bg-[#0b0b0e] border-b border-slate-200 dark:border-zinc-900 px-4 py-1.5 flex items-center justify-between text-[10px] font-mono text-zinc-500">
                    <span>Usage Example</span>
                    <button
                      onClick={() => copyToClipboard(pkg.codeExample, i * 2 + 1)}
                      className="hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer flex items-center gap-1"
                    >
                      {copiedIndex === i * 2 + 1 ? (
                        <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                  <div className="p-4 text-xs font-mono text-zinc-800 dark:text-zinc-300 overflow-x-auto leading-relaxed">
                    <pre>
                      <code>{pkg.codeExample}</code>
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
