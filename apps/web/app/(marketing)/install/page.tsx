"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";

type RuntimeTab = "typescript" | "python" | "wasm";

const quickstarts: Record<
  RuntimeTab,
  {
    label: string;
    install: string;
    code: string;
    expectedOutput: string;
  }
> = {
  typescript: {
    label: "TypeScript / Node.js",
    install: "pnpm add @fidel-tools/core @fidel-tools/lang-am",
    code: `import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

const nlp = new Pipeline(amPack);
console.log(nlp.normalize("ሐኪም ኀይሉ ሰላምምምም"));
console.log(nlp.stem("ልጆቻቸውን"));`,
    expectedOutput: `ሀኪም ሀይሉ ሰላም
ልጅ`,
  },
  python: {
    label: "Python (PyO3 Rust Extension)",
    install: "pip install fidel-tools",
    code: `import fidel_tools as fidel

nlp = fidel.Pipeline(fidel.get_amharic_pack())
print(nlp.normalize("ሐኪም ኀይሉ ሰላምምምም"))
print(nlp.stem("ልጆቻቸውን"))`,
    expectedOutput: `ሀኪም ሀይሉ ሰላም
ልጅ`,
  },
  wasm: {
    label: "Browser / WebAssembly",
    install: "pnpm add @fidel-tools/core @fidel-tools/core-native @fidel-tools/lang-am",
    code: `import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

const nlp = new Pipeline(amPack);
console.log(nlp.isNativeEnabled, nlp.normalize("ኣዲስ ኣበባ"), nlp.convertNumbers("፩፼፼"));`,
    expectedOutput: `true አዲስ አበባ 100000000`,
  },
};

const recipes = [
  {
    title: "1. Search Indexing Across Homophone Variants",
    desc: "Normalize homophones (ሐ/ኀ/ሃ → ሀ, ፀ → ጸ, ሠ → ሰ) and stem inflected forms so queries like ሃኪም match documents containing ሐኪም.",
    code: `const idx = nlp.indexDocuments([
  { id: "d1", content: "ሐኪም ኀይሉ መጽሐፍ ገዛ" },
]);
const q = nlp.indexQuery("ሃኪም መፅሀፍ");
// Both produce canonical stem keys: "ሀኪም", "መጽሀፍ"`,
  },
  {
    title: "2. Whole-Token Stopword Removal & Stemming",
    desc: "Filter Amharic function words without leaving orphaned የ/ለ/በ/ከ prefixes on content words like የተጨማሪ or የመንግስት.",
    code: `const cleaned = nlp.removeStopwords("ያወጣውን የተጨማሪ እሴት");
// -> "ያወጣውን የተጨማሪ እሴት"
const res = nlp.process("እሱ እና እሷ ወደ ከተማችን ሄዱ።");
// res.stems -> ["ከተማ", "ሄድ"]`,
  },
  {
    title: "3. Ethiopic Numeral Extraction",
    desc: "Convert Ge'ez numerals inline—including stacked ፼ (10,000 × 10,000 = 100,000,000)—to Arabic digits.",
    code: `const text = nlp.convertNumbers("በ፲፱፻፹፯ ዓ.ም. ፩፼፼ ብር ተመደበ።");
// -> "በ1987 ዓ.ም. 100000000 ብር ተመደበ።"`,
  },
  {
    title: "4. Batch Normalization",
    desc: "Normalize arrays of documents across a single WASM/PyO3 boundary call to minimize FFI overhead.",
    code: `const out = nlp.normalizeBatch([
  "ሐኪም ኀይሉ",
  "ኣዲስ ኣበባ",
  "መጽሐፍ እና መፅሐፍ",
]);
// -> ["ሀኪም ሀይሉ", "አዲስ አበባ", "መጽሀፍ እና መጽሀፍ"]`,
  },
];

export default function InstallPage() {
  const [activeTab, setActiveTab] = useState<RuntimeTab>("typescript");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const current = quickstarts[activeTab];

  return (
    <div className="max-w-5xl mx-auto px-6 sm:px-10 py-16 space-y-16">
      <div className="space-y-4">
        <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
          Local-First Quickstart &middot; No Account Required
        </p>
        <h1 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
          Install &amp; Run Fidel NLP
        </h1>
        <p className="text-[15px] text-[#666661] dark:text-[#8e8e93] max-w-2xl leading-[1.65]">
          Run Amharic normalization, stemming, tokenization, transliteration, and Ethiopic numeral
          conversion locally in TypeScript, Python, or Browser WebAssembly with zero API keys.
        </p>
      </div>

      {/* Runtime Tabs */}
      <section className="space-y-4">
        <div className="flex flex-wrap gap-6 border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
          {(Object.keys(quickstarts) as RuntimeTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`text-[13px] font-medium transition-colors cursor-pointer ${
                activeTab === tab
                  ? "text-[#111110] dark:text-[#f4f4f5] underline underline-offset-8"
                  : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
              }`}
            >
              {quickstarts[tab].label}
            </button>
          ))}
        </div>

        <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0d0d0f] p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                1. Install
              </span>
              <button
                type="button"
                onClick={() => copy("install", current.install)}
                className="text-[11px] font-mono text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === "install" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedKey === "install" ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="p-3 rounded border border-black/[0.06] dark:border-white/[0.06] bg-[#fafaf9] dark:bg-[#080809] text-xs font-mono text-[#111110] dark:text-[#f4f4f5] overflow-x-auto">
              <code>{current.install}</code>
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                2. 5-Line Example
              </span>
              <button
                type="button"
                onClick={() => copy("code", current.code)}
                className="text-[11px] font-mono text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === "code" ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedKey === "code" ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="p-4 rounded border border-black/[0.06] dark:border-white/[0.06] bg-[#fafaf9] dark:bg-[#080809] text-xs font-mono text-[#111110] dark:text-[#f4f4f5] overflow-x-auto leading-relaxed">
              <code>{current.code}</code>
            </pre>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-emerald-600 dark:text-emerald-400 block">
              3. Expected Output (Verified in CI)
            </span>
            <pre className="p-3 rounded border border-emerald-500/20 bg-emerald-500/5 text-xs font-mono text-[#111110] dark:text-emerald-300 overflow-x-auto">
              <code>{current.expectedOutput}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Recipes */}
      <section className="space-y-6">
        <h2 className="text-xl font-medium tracking-tight text-[#111110] dark:text-[#f4f4f5]">
          Common Recipes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {recipes.map((recipe) => (
            <div
              key={recipe.title}
              className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0d0d0f] p-5 space-y-3"
            >
              <h3 className="text-sm font-medium text-[#111110] dark:text-[#f4f4f5]">
                {recipe.title}
              </h3>
              <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                {recipe.desc}
              </p>
              <pre className="p-3 rounded border border-black/[0.06] dark:border-white/[0.06] bg-[#fafaf9] dark:bg-[#080809] text-[11px] font-mono text-[#111110] dark:text-[#f4f4f5] overflow-x-auto leading-relaxed">
                <code>{recipe.code}</code>
              </pre>
            </div>
          ))}
        </div>
      </section>

      {/* Troubleshooting */}
      <section className="space-y-4">
        <h2 className="text-xl font-medium tracking-tight text-[#111110] dark:text-[#f4f4f5]">
          Troubleshooting
        </h2>
        <div className="rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0d0d0f] p-6 space-y-4 text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
          <div>
            <p className="font-medium text-[#111110] dark:text-[#f4f4f5]">
              Labialized characters (ቋንቋ, ጓደኛ, ኳስ) are not expanded by default
            </p>
            <p>
              Destructive labialized expansion (e.g. ቋንቋ → ቁዋንቁዋ) is disabled by default. Pass{" "}
              <code className="font-mono text-[#111110] dark:text-[#f4f4f5]">
                {"{ expandLabialized: true }"}
              </code>{" "}
              to <code className="font-mono">normalize()</code> if you explicitly want phonetic
              expansion.
            </p>
          </div>
          <div>
            <p className="font-medium text-[#111110] dark:text-[#f4f4f5]">
              Building Python PyO3 extension from source on Python 3.13+
            </p>
            <p>
              If no prebuilt wheel matches your Python version, build with{" "}
              <code className="font-mono text-[#111110] dark:text-[#f4f4f5]">
                PYO3_USE_ABI3_FORWARD_COMPATIBILITY=1 maturin develop --release
              </code>
              . Pure Python fallbacks remain active automatically if the native module is absent.
            </p>
          </div>
          <div>
            <p className="font-medium text-[#111110] dark:text-[#f4f4f5]">
              Known script &amp; module limitations
            </p>
            <p>
              See{" "}
              <Link href="/docs/limitations" className="underline underline-offset-4 text-[#111110] dark:text-[#f4f4f5]">
                /docs/limitations
              </Link>{" "}
              for transliteration homophone behavior, stemmer modes ({" "}
              <code className="font-mono">light</code> vs <code className="font-mono">aggressive</code>
              ), and the experimental status of sentiment analysis.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
