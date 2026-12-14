"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Copy } from "lucide-react";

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
    label: "Python (PyO3)",
    install: "pip install fidel-tools",
    code: `import fidel_tools as fidel

nlp = fidel.Pipeline(fidel.get_amharic_pack())
print(nlp.normalize("ሐኪም ኀይሉ ሰላምምምም"))
print(nlp.stem("ልጆቻቸውን"))`,
    expectedOutput: `ሀኪም ሀይሉ ሰላም
ልጅ`,
  },
  wasm: {
    label: "Browser / WASM",
    install: "pnpm add @fidel-tools/core @fidel-tools/core-native @fidel-tools/lang-am",
    code: `import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

const nlp = new Pipeline(amPack);
console.log(nlp.isNativeEnabled, nlp.normalize("ኣዲስ ኣበባ"), nlp.convertNumbers("፩፼፼"));`,
    expectedOutput: `true አዲስ አበባ 100000000`,
  },
};

const recipes: { id?: string; title: string; desc: string; code: string }[] = [
  {
    id: "amharic-news-search",
    title: "1. Real-World Use Case: Indexing Amharic News for Search",
    desc: "Normalize homophones (ሐ/ኀ/ሃ → ሀ, ፀ → ጸ, ሠ → ሰ), expand abbreviations (ት/ቤት → ትምህርት ቤት), and stem inflected forms so user queries like ሃኪም መፅሀፍ አመት match news headlines containing ሐኪም, መጽሐፎችን, and ዓመታት.",
    code: `const idx = nlp.indexDocuments([
  { id: "news-1", content: "ሐኪም ኀይሉ ከሃያ ዓመታት በፊት መጽሐፎችን ለት/ቤት አበረከቱ።" },
]);
const q = nlp.indexQuery("ሃኪም መፅሀፍ አመት ትምህርት ቤት");
// Both index and query share canonical keys: "ሀኪም", "መጽሀፍ", "አመት", "ትምህርት", "ቤት"`,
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
    <main className="max-w-5xl mx-auto px-6 sm:px-10 py-16 sm:py-24">
      <div className="flex flex-col lg:flex-row gap-14 lg:gap-16 items-start">
        {/* Left Sticky Rail */}
        <div className="lg:w-[32%] lg:sticky lg:top-24 space-y-6">
          <div className="space-y-3">
            <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
              Local-First Quickstart
            </span>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5] leading-[1.1]">
              Install &amp; run in 30 seconds.
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              Run Amharic normalization, stemming, tokenization, transliteration, and Ge&apos;ez
              numeral conversion locally in TypeScript, Python, or Browser WASM—no account or API
              key needed.
            </p>
          </div>

          <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-2 text-xs font-mono text-[#9a9a94] dark:text-[#52525b]">
            <a
              href="#quickstart"
              className="block text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
            >
              01 / Quickstart
            </a>
            <a
              href="#amharic-news-search"
              className="block text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
            >
              02 / Amharic News Search
            </a>
            <a
              href="#recipes"
              className="block text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
            >
              03 / Common Recipes
            </a>
            <a
              href="#troubleshooting"
              className="block text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
            >
              04 / Troubleshooting
            </a>
            <div className="pt-2">
              <Link
                href="/docs/limitations"
                className="text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] inline-flex items-center gap-0.5 transition-colors"
              >
                <span>Known Limitations</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Editorial Column */}
        <div className="lg:w-[68%] space-y-16">
          {/* Quickstart */}
          <section id="quickstart" className="space-y-6">
            <div className="flex flex-wrap gap-6 border-b border-black/[0.09] dark:border-white/[0.09] pb-3">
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

            <div className="space-y-4">
              <div className="flex items-center justify-between border-y border-black/[0.08] dark:border-white/[0.08] py-2.5 text-xs font-mono text-[#111110] dark:text-[#f4f4f5]">
                <span className="truncate pr-4">$ {current.install}</span>
                <button
                  type="button"
                  onClick={() => copy("install", current.install)}
                  className="text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer shrink-0"
                  aria-label="Copy install command"
                >
                  {copiedKey === "install" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="relative pt-1">
                <button
                  type="button"
                  onClick={() => copy("code", current.code)}
                  className="absolute top-1 right-0 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
                  aria-label="Copy example code"
                >
                  {copiedKey === "code" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <pre className="text-xs font-mono text-[#666661] dark:text-[#a1a1aa] overflow-x-auto leading-[1.7] pr-8">
                  <code>{current.code}</code>
                </pre>
              </div>

              <div className="border-t border-black/[0.08] dark:border-white/[0.08] pt-3 space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
                  Expected Output (Verified in CI)
                </span>
                <pre className="text-xs font-mono text-[#111110] dark:text-[#f4f4f5] overflow-x-auto leading-[1.7]">
                  <code>{current.expectedOutput}</code>
                </pre>
              </div>
            </div>
          </section>

          {/* Recipes */}
          <section id="recipes" className="space-y-4">
            <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              Common Recipes
            </h2>
            <div className="border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09]">
              {recipes.map((recipe) => (
                <article key={recipe.title} id={recipe.id} className="py-7 space-y-3 scroll-mt-24">
                  <h3 className="text-sm font-medium text-[#111110] dark:text-[#f4f4f5]">
                    {recipe.title}
                  </h3>
                  <p className="text-[13px] text-[#666661] dark:text-[#8e8e93] leading-[1.65]">
                    {recipe.desc}
                  </p>
                  <pre className="text-xs font-mono text-[#666661] dark:text-[#a1a1aa] overflow-x-auto leading-[1.7] pt-1">
                    <code>{recipe.code}</code>
                  </pre>
                </article>
              ))}
            </div>
          </section>

          {/* Troubleshooting */}
          <section id="troubleshooting" className="space-y-4">
            <h2 className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              Troubleshooting
            </h2>
            <div className="border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09] text-[13px] text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              <div className="py-6 space-y-1.5">
                <p className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                  Labialized characters (ቋንቋ, ጓደኛ, ኳስ) are not expanded by default
                </p>
                <p>
                  Destructive labialized expansion (e.g. ቋንቋ → ቁዋንቁዋ) is disabled by default.
                  Pass{" "}
                  <code className="font-mono text-[#111110] dark:text-[#f4f4f5]">
                    {"{ expandLabialized: true }"}
                  </code>{" "}
                  to <code className="font-mono">normalize()</code> if you explicitly want phonetic
                  expansion.
                </p>
              </div>
              <div className="py-6 space-y-1.5">
                <p className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                  Building Python PyO3 extension from source on Python 3.13+
                </p>
                <p>
                  If no prebuilt wheel matches your Python version, build with{" "}
                  <code className="font-mono text-[#111110] dark:text-[#f4f4f5]">
                    PYO3_USE_ABI3_FORWARD_COMPATIBILITY=1 maturin develop --release
                  </code>
                  . Pure Python fallbacks remain active automatically if the native module is
                  absent.
                </p>
              </div>
              <div className="py-6 space-y-1.5">
                <p className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                  Known script &amp; module limitations
                </p>
                <p>
                  See{" "}
                  <Link
                    href="/docs/limitations"
                    className="underline underline-offset-4 text-[#111110] dark:text-[#f4f4f5]"
                  >
                    /docs/limitations
                  </Link>{" "}
                  for transliteration homophone behavior, stemmer modes (
                  <code className="font-mono">light</code> vs{" "}
                  <code className="font-mono">aggressive</code>), and the experimental status of
                  sentiment analysis.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
