"use client";

import { ArrowRight, Check, Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import LandingPlayground from "@/components/landing-playground";
import { useSession } from "@/lib/auth-client";
import accuracyData from "../../../../benchmark/accuracy_results.json";
import pySpeedData from "../../../../benchmark/python_speed_results.json";
import searchRecallData from "../../../../benchmark/search_recall_results.json";
import speedData from "../../../../benchmark/speed_results.json";

type CodeTab = "cli" | "python" | "prompt" | "mcp" | "skills";

export default function HomePage() {
  const { data: session } = useSession();
  const [activeCodeTab, setActiveCodeTab] = useState<CodeTab>("cli");
  const [copiedText, setCopiedText] = useState(false);

  const jsOps = speedData.medium.js.throughput;
  const wasmOps = speedData.medium.wasm.throughput;
  const pyOps = pySpeedData.medium.throughput;

  const maxOps = Math.max(jsOps, wasmOps, pyOps);
  const minOps = Math.min(jsOps, wasmOps, pyOps);

  const benchmarkRows = [
    {
      name: "Python PyO3",
      runtime: "Rust extension (PyO3)",
      ops: pyOps,
      latency: pySpeedData.medium.avg,
    },
    {
      name: "WASM / Rust Engine",
      runtime: "Node.js + WebAssembly",
      ops: wasmOps,
      latency: speedData.medium.wasm.p50,
    },
    {
      name: "JavaScript Fallback",
      runtime: "Pure TypeScript",
      ops: jsOps,
      latency: speedData.medium.js.p50,
    },
  ];

  const capabilities = [
    {
      title: "Lexical Normalization",
      desc: "Collapses homophone and orthographic glyph variations (ሀ/ሐ/ኀ, ሠ/ሰ, ዐ/አ) before indexing.",
    },
    {
      title: "Rule-Based Stemmer",
      desc: "Strips inflected prefixes, suffixes, and infixes using morphological rules and protected roots.",
    },
    {
      title: "Bidirectional Transliteration",
      desc: "Phonetic Felig and SERA mapping between ASCII strings and Ethiopic script. See /docs/limitations for homophones.",
    },
    {
      title: "Boundary Tokenization",
      desc: "Handles Amharic compound abbreviations, delimiters, sentence punctuation, and Ge'ez numerals.",
    },
    {
      title: "Optional Hosted Cloud API",
      desc: "Run locally by default, or use the hosted REST API for zero-install HTTP access from non-JS/Python services, centralized API keys, and usage analytics.",
    },
    {
      title: "Cross-Runtime Bindings",
      desc: "Conformance-tested parity across TypeScript, Rust WASM, and Python PyO3.",
    },
  ];

  const architecturePoints = [
    {
      title: "Schema-First (JSON vs. Code)",
      desc: "Amharic is production-ready today. Tigrinya and Ge'ez packs are on the roadmap, and Oromo (primarily written in Latin script / Qubee) is planned as a dedicated Latin-script pack.",
    },
    {
      title: "Normalization-First Pipeline",
      desc: "Collapse spelling variations before tokenization so downstream search and ML engines see identical semantic tokens.",
    },
    {
      title: "Edge-Ready (<250KB)",
      desc: "Zero heavy neural weights. Run locally in browsers, serverless functions, or edge runtimes with zero network latency.",
    },
    {
      title: "Shared Script Adapters",
      desc: "Syllabary and Unicode rules live in a shared ScriptAdapter so related languages reuse one core engine.",
    },
  ];

  const comparisonPoints = [
    {
      topic: "Homophone & Glyph Folding",
      adhoc:
        "Fragile find-and-replace misses 4th-order glyphs (ሃ/ሓ/ኃ), labialized forms, and gemination.",
      fidel:
        "Schema-driven char_map collapses ሀ/ሐ/ኀ, ሠ/ሰ, ፀ/ጸ, and ዐ/አ deterministically before indexing.",
    },
    {
      topic: "Stopwords & Stemming",
      adhoc:
        "Substring stripping leaves orphaned የ/ለ/በ/ከ prefixes or chops roots like በፊት and መስሪያ.",
      fidel:
        "Whole-token stopwords plus protected-root, lexicon-guarded affix rules across light and aggressive modes.",
    },
    {
      topic: "Punctuation & Abbreviations",
      adhoc:
        "Naive whitespace/period splits break compound forms like ት/ቤት, ዓ.ም., and ፡ vs ፡፡ delimiters.",
      fidel:
        "Lexical analyzer and boundary tokenizer expand known abbreviations and preserve Ethiopic delimiters.",
    },
    {
      topic: "Cross-Runtime Parity",
      adhoc:
        "Divergent JS/Python scripts silently produce mismatched search keys between browser, API, and ETL.",
      fidel:
        "One Rust core with TypeScript, WASM, and Python bindings verified by a shared conformance suite.",
    },
  ];

  const codeSnippets: Record<CodeTab, string> = {
    cli: `npm install @fidel-tools/core @fidel-tools/lang-am\n\nimport { Pipeline } from "@fidel-tools/core";\nimport amPack from "@fidel-tools/lang-am";\n\nconst nlp = new Pipeline(amPack);\nnlp.stem("ልጆቻቸውን"); // -> "ልጅ"`,
    python: `pip install fidel-tools\n\nfrom fidel_tools import Pipeline, get_amharic_pack\n\nnlp = Pipeline(get_amharic_pack())\nnlp.stem("ልጆቻቸውን") # -> "ልጅ"`,
    prompt: `{\n  "lexeme": "ልጆቻቸውን",\n  "stem": "ልጅ",\n  "morphemes": ["ልጅ", "ዎች", "ቸው", "ን"]\n}`,
    mcp: `{\n  "mcpServers": {\n    "fidel-tools": {\n      "command": "npx",\n      "args": ["-y", "@fidel-tools/mcp-server"]\n    }\n  }\n}`,
    skills: `import { amharicNlpSkill } from "@fidel-tools/skills";\n\nconst agent = new Agent({\n  skills: [amharicNlpSkill]\n});\n\nawait agent.run("Stem the Amharic text...");`,
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  return (
    <main className="flex-grow w-full max-w-5xl mx-auto px-6 sm:px-10">
      {/* Hero */}
      <section className="pt-16 pb-20 sm:pt-24 sm:pb-28 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
            Fidel NLP &middot; v0.4.6
          </p>
          <h1 className="text-4xl sm:text-[46px] font-medium tracking-[-0.035em] leading-[1.08] text-[#111110] dark:text-[#f4f4f5]">
            Schema-driven NLP for Amharic and Ethiopic scripts.
          </h1>
          <p className="text-[15px] sm:text-base leading-[1.65] text-[#666661] dark:text-[#8e8e93] max-w-lg">
            Local-first stemmers, lexical normalizers, tokenizers, Ge&apos;ez numeral converters,
            and bidirectional ASCII transliteration (see{" "}
            <Link
              href="/docs/limitations"
              className="underline underline-offset-4 hover:text-[#111110] dark:hover:text-[#f4f4f5]"
            >
              known limitations
            </Link>
            )—powered by a Rust core with TypeScript, WASM, and Python (PyO3) bindings, verified by
            a{" "}
            <Link
              href="/benchmarks"
              className="underline underline-offset-4 hover:text-[#111110] dark:hover:text-[#f4f4f5]"
            >
              cross-runtime conformance suite
            </Link>
            .
          </p>
          <div className="flex flex-wrap items-center gap-6 pt-2">
            {session ? (
              <Link
                href="/dashboard"
                className="px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity inline-flex items-center gap-1.5"
              >
                <span>Open Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link
                href="/install"
                className="px-4 py-2 rounded text-[13px] font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity inline-flex items-center gap-1.5"
              >
                <span>Get started</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
            <Link
              href="/benchmarks"
              className="text-[13px] font-medium text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors inline-flex items-center gap-1.5"
            >
              <span>Benchmarks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Clean hairline-framed code switcher (no traffic-light dots) */}
        <div className="lg:col-span-6 w-full border-y border-black/[0.09] dark:border-white/[0.09]">
          <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08]">
            <div className="flex items-center overflow-x-auto scrollbar-none text-xs font-mono">
              {[
                { id: "cli", label: "pnpm" },
                { id: "python", label: "python" },
                { id: "mcp", label: "mcp" },
                { id: "skills", label: "skill" },
                { id: "prompt", label: "schema" },
              ].map((tab) => {
                const active = activeCodeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCodeTab(tab.id as CodeTab)}
                    className={`px-3.5 py-2.5 transition-colors cursor-pointer whitespace-nowrap border-b-2 -mb-px ${
                      active
                        ? "border-[#111110] dark:border-[#f4f4f5] text-[#111110] dark:text-[#f4f4f5]"
                        : "border-transparent text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => copyToClipboard(codeSnippets[activeCodeTab])}
              className="p-2 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer shrink-0"
              title="Copy snippet"
              aria-label="Copy code snippet"
            >
              {copiedText ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="py-5 px-1 font-mono text-xs text-[#111110] dark:text-[#d4d4d8] min-h-[168px] overflow-x-auto">
            <pre className="whitespace-pre leading-[1.7] select-all">
              <code>{codeSnippets[activeCodeTab]}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Playground */}
      <section className="pb-24 sm:pb-28 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
            Playground
          </h2>
          <p className="text-[13px] text-[#666661] dark:text-[#8e8e93]">
            Edit Amharic text below to run normalization, stemming, and WASM checks locally.
          </p>
        </div>
        <LandingPlayground />
      </section>

      {/* Capabilities */}
      <section className="pb-24 sm:pb-28 space-y-6">
        <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
          Capabilities
        </h2>
        <div className="border-y border-black/[0.09] dark:border-white/[0.09] grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-x-12">
          {capabilities.map((feat, i) => (
            <div
              key={feat.title}
              className={`py-6 space-y-1.5 ${
                i >= 2 ? "md:border-t md:border-black/[0.09] md:dark:border-white/[0.09]" : ""
              }`}
            >
              <h3 className="text-[15px] font-medium text-[#111110] dark:text-[#f4f4f5]">
                {feat.title}
              </h3>
              <p className="text-[13px] leading-[1.65] text-[#666661] dark:text-[#8e8e93]">
                {feat.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture */}
      <section className="pb-24 sm:pb-28 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-4 space-y-3">
          <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
            Architecture
          </h2>
          <p className="text-2xl font-medium tracking-[-0.025em] leading-snug text-[#111110] dark:text-[#f4f4f5]">
            Built from the script up.
          </p>
          <p className="text-[14px] leading-[1.7] text-[#666661] dark:text-[#8e8e93]">
            English-centric NLP toolkits break on Ge&apos;ez morphology and homophone ambiguity.
            Fidel NLP separates script rules into declarative schemas over one fast core.
          </p>
        </div>

        <div className="lg:col-span-8 border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09]">
          {architecturePoints.map((item) => (
            <div
              key={item.title}
              className="py-5 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 sm:gap-8 items-baseline"
            >
              <h3 className="text-[14px] font-medium text-[#111110] dark:text-[#f4f4f5]">
                {item.title}
              </h3>
              <p className="text-[13px] leading-[1.65] text-[#666661] dark:text-[#8e8e93]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Why Not Regex / Ad-hoc Scripts */}
      <section className="pb-24 sm:pb-28 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div className="space-y-1">
            <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              Why Not Regex or Ad-Hoc Scripts
            </h2>
            <p className="text-[13px] text-[#666661] dark:text-[#8e8e93]">
              Where quick regex replacements break on Ge&apos;ez script and how Fidel NLP handles
              them.
            </p>
          </div>
          <Link
            href="/install#amharic-news-search"
            className="text-[13px] font-medium text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <span>See Amharic news search example</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09]">
          {comparisonPoints.map((row) => (
            <div
              key={row.topic}
              className="py-5 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 items-baseline"
            >
              <h3 className="md:col-span-3 text-[14px] font-medium text-[#111110] dark:text-[#f4f4f5]">
                {row.topic}
              </h3>
              <p className="md:col-span-4 text-[13px] leading-[1.6] text-[#9a9a94] dark:text-[#71717a]">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] block mb-0.5">
                  Ad-hoc script
                </span>
                {row.adhoc}
              </p>
              <p className="md:col-span-5 text-[13px] leading-[1.6] text-[#666661] dark:text-[#a1a1aa]">
                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#111110] dark:text-[#f4f4f5] block mb-0.5">
                  Fidel NLP
                </span>
                {row.fidel}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Performance & Accuracy */}
      <section className="pb-24 sm:pb-28 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div className="space-y-1">
            <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              Performance &amp; Accuracy
            </h2>
            <p className="text-[13px] text-[#666661] dark:text-[#8e8e93]">
              Held-out evaluation quality alongside throughput on ~200-character Amharic paragraphs.
            </p>
          </div>
          <Link
            href="/benchmarks"
            className="text-[13px] font-medium text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <span>Full benchmarks</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="border-y border-black/[0.09] dark:border-white/[0.09] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-black/[0.09] dark:divide-white/[0.09]">
          <div className="py-5 sm:pr-6 space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
              Normalization Match
            </span>
            <div className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
              {accuracyData.normalization.jsAcc.toFixed(1)}%
            </div>
            <p className="text-xs text-[#666661] dark:text-[#8e8e93]">
              vs {accuracyData.baselines.normalizationNoOpAcc.toFixed(0)}% no-op baseline
            </p>
          </div>

          <div className="py-5 sm:px-6 space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
              Search Recall Gain
            </span>
            <div className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
              {searchRecallData.baselineRecall.toFixed(0)}% &rarr;{" "}
              {searchRecallData.fidelRecall.toFixed(0)}%
            </div>
            <p className="text-xs text-[#666661] dark:text-[#8e8e93]">
              +{searchRecallData.absoluteGain.toFixed(0)}% on homophone + inflected queries
            </p>
          </div>

          <div className="py-5 sm:px-6 space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
              Light Stemmer Match
            </span>
            <div className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
              {accuracyData.stemming.acc.toFixed(1)}%
            </div>
            <p className="text-xs text-[#666661] dark:text-[#8e8e93]">
              vs {accuracyData.baselines.stemmingIdentityAcc.toFixed(1)}% identity (test split)
            </p>
          </div>

          <div className="py-5 lg:pl-6 space-y-1">
            <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
              Boundary F1
            </span>
            <div className="text-2xl font-medium font-mono text-[#111110] dark:text-[#f4f4f5]">
              {accuracyData.tokenization.f1.toFixed(1)}%
            </div>
            <p className="text-xs text-[#666661] dark:text-[#8e8e93]">
              {accuracyData.stopwords.acc.toFixed(0)}% stopword precision
            </p>
          </div>
        </div>

        <div className="border-y border-black/[0.09] dark:border-white/[0.09] py-4 px-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
              In Practice &middot; Amharic News Search Indexing
            </span>
            <p className="text-[13px] text-[#666661] dark:text-[#8e8e93]">
              Normalize homophones, expand abbreviations (<code className="font-mono">ት/ቤት</code>),
              and stem headlines before indexing to raise retrieval recall from{" "}
              {searchRecallData.baselineRecall.toFixed(0)}% to{" "}
              {searchRecallData.fidelRecall.toFixed(0)}%.
            </p>
          </div>
          <Link
            href="/install#amharic-news-search"
            className="text-[13px] font-medium text-[#111110] dark:text-[#f4f4f5] hover:opacity-80 transition-opacity inline-flex items-center gap-1.5 shrink-0"
          >
            <span>View recipe</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09]">
          {benchmarkRows.map((row) => {
            const pct = `${((row.ops / maxOps) * 100).toFixed(1)}%`;
            const speedup = (row.ops / minOps).toFixed(2);
            return (
              <div
                key={row.name}
                className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center"
              >
                <div className="sm:col-span-4">
                  <p className="text-[14px] font-medium text-[#111110] dark:text-[#f4f4f5]">
                    {row.name}
                  </p>
                  <p className="text-xs text-[#9a9a94] dark:text-[#52525b]">{row.runtime}</p>
                </div>

                <div className="sm:col-span-4">
                  <div className="h-[2px] w-full bg-black/[0.07] dark:bg-white/[0.07]">
                    <div className="h-full bg-[#111110] dark:bg-[#f4f4f5]" style={{ width: pct }} />
                  </div>
                </div>

                <div className="sm:col-span-4 flex items-baseline justify-between sm:justify-end gap-5 font-mono text-xs">
                  <span className="text-[#111110] dark:text-[#f4f4f5]">
                    {Math.round(row.ops).toLocaleString()} ops/s
                  </span>
                  <span className="text-[#666661] dark:text-[#8e8e93]">
                    {row.latency.toFixed(2)} &mu;s
                  </span>
                  <span className="text-[#9a9a94] dark:text-[#52525b] w-12 text-right">
                    {speedup}x
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
