"use client";

import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am/am.json";
import { ArrowRight, Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

// Initialize local pipeline with imported Amharic pack
const nlp = new Pipeline(amPack as any);

const previewTabs = [
  { id: "pipeline", label: "Pipeline" },
  { id: "transliterator", label: "Transliterator" },
  { id: "stemmer", label: "Stemmer" },
  { id: "stopword", label: "Stopwords" },
  { id: "lexical", label: "Abbreviations" },
  { id: "engine", label: "JS vs WASM" },
] as const;

type TabId = (typeof previewTabs)[number]["id"];
type TransLang = "am" | "en";

export default function LandingPlayground() {
  const [inputText, setInputText] = useState(
    "የገንዘብ ሚኒስቴር ምክር ቤት ከሃያ ዓመታት በፊት ያወጣውን የተጨማሪ እሴት ታክስ ቫት አዋጅን የሚተካ ረቂቅ ተዘጋጀ። ት/ቤት እና መስሪያ ቤት",
  );
  const [activeTab, setActiveTab] = useState<TabId>("pipeline");
  const [transLang, setTransLang] = useState<TransLang>("am");
  const [copied, setCopied] = useState(false);

  const [benchmarking, setBenchmarking] = useState(false);
  const [jsResult, setJsResult] = useState<{ time: number; ops: number } | null>(null);
  const [wasmResult, setWasmResult] = useState<{ time: number; ops: number } | null>(null);

  useEffect(() => {
    setJsResult(null);
    setWasmResult(null);
  }, [inputText]);

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const codeSnippets: Record<TabId, string> = {
    pipeline: `import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

const nlp = new Pipeline(amPack);
const corpus = "${inputText.slice(0, 30)}...";

const lexed = nlp.lexAnalyze(corpus);
const clean = nlp.removeStopwords(lexed);
const stems = clean.split(" ").map(w => nlp.stem(w));`,

    transliterator: `import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

const nlp = new Pipeline(amPack);
const word = "${transLang === "am" ? "ወንበር" : "wenber"}";

const result = nlp.feligTransliterate(word, "${transLang}");`,

    stemmer: `import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

const nlp = new Pipeline(amPack);
const stem = nlp.stem("ልጆቻቸውን"); // -> ልጅ`,

    stopword: `import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

const nlp = new Pipeline(amPack);
const clean = nlp.removeStopwords("እነሱ ወደ ትምህርት ቤት ሄዱ");`,

    lexical: `import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

const nlp = new Pipeline(amPack);
const normalized = nlp.lexAnalyze("ት/ቤት እና መስሪያ ቤት");
// -> "ትምህርት ቤት እና መስሪያ ቤት"`,

    engine: `// Transparent backend selection
import { Pipeline } from "@fidel-tools/core";
import amPack from "@fidel-tools/lang-am";

// Boots with WebAssembly normalizer if available,
// falling back to pure JS normalizer transparently.
const nlp = new Pipeline(amPack);
const normalized = nlp.normalize("ሐኪም ኀይሉ");`,
  };

  const sanitize = (val: string) => val.replace(/[.?"',/#!$%^&*;:፤።{}=\-_`~()]/g, "");

  const localJsNormalize = (text: string, pack: any): string => {
    if (!text) return "";
    if (!pack.normalization) return text;
    let normalized = text;
    const charMap = pack.normalization.char_map || {};
    const labializedMap = pack.normalization.labialized_map || {};

    if (Object.keys(charMap).length > 0 || Object.keys(labializedMap).length > 0) {
      const charKeys = Object.keys(charMap);
      const labKeys = Object.keys(labializedMap);
      const allKeys = [...new Set([...charKeys, ...labKeys])].sort((a, b) => b.length - a.length);
      if (allKeys.length > 0) {
        const escapedKeys = allKeys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        const regex = new RegExp(escapedKeys.join("|"), "g");
        normalized = normalized.replace(regex, (m) => labializedMap[m] || charMap[m] || m);
      }
    }

    const threshold = pack.normalization.gemination_threshold ?? 2;
    if (threshold > 0) {
      const regex = new RegExp(`([^\\s])\\1{${threshold},}`, "g");
      normalized = normalized.replace(regex, (match, p1) => p1.repeat(threshold));
    }
    return normalized;
  };

  const runClientBenchmark = () => {
    setBenchmarking(true);
    setTimeout(() => {
      const runs = 2000;
      const text = inputText;
      const pack = amPack as any;

      for (let i = 0; i < 100; i++) {
        localJsNormalize(text, pack);
        nlp.normalize(text);
      }

      const startJs = performance.now();
      for (let i = 0; i < runs; i++) {
        localJsNormalize(text, pack);
      }
      const jsTime = performance.now() - startJs;

      const startWasm = performance.now();
      for (let i = 0; i < runs; i++) {
        nlp.normalize(text);
      }
      const wasmTime = performance.now() - startWasm;

      setJsResult({
        time: (jsTime / runs) * 1000,
        ops: Math.round((runs / jsTime) * 1000),
      });

      setWasmResult({
        time: (wasmTime / runs) * 1000,
        ops: Math.round((runs / wasmTime) * 1000),
      });

      setBenchmarking(false);
    }, 100);
  };

  const renderActiveVisualizer = () => {
    const lexed = nlp.lexAnalyze(inputText);
    const cleaned = nlp.removeStopwords(lexed);
    const tokens = inputText.split(/\s+/).filter(Boolean);

    switch (activeTab) {
      case "pipeline": {
        const stems = cleaned
          .split(/\s+/)
          .filter(Boolean)
          .map((word) => nlp.stem(word));
        return (
          <div className="divide-y divide-black/[0.08] dark:divide-white/[0.08]">
            <div className="pb-3.5 space-y-1">
              <span className="block text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                1. Lexical Normalization
              </span>
              <p className="text-xs font-mono text-[#111110] dark:text-[#f4f4f5] leading-relaxed break-words">
                {lexed}
              </p>
            </div>
            <div className="py-3.5 space-y-1">
              <span className="block text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                2. Stopword Filtering
              </span>
              <p className="text-xs font-mono text-[#666661] dark:text-[#8e8e93] leading-relaxed break-words">
                {cleaned}
              </p>
            </div>
            <div className="pt-3.5 space-y-2.5">
              <span className="block text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                3. Stemmed Output (Space-Separated)
              </span>
              <p className="text-xs font-mono text-[#111110] dark:text-[#f4f4f5] leading-relaxed break-words">
                {stems.join(" ")}
              </p>
              <div className="max-h-[96px] overflow-y-auto border-t border-black/[0.06] dark:border-white/[0.06] pt-2">
                <table className="w-full text-[11px] font-mono">
                  <thead>
                    <tr className="text-left text-[#9a9a94] dark:text-[#52525b]">
                      <th className="pb-1 pr-3 font-medium">Input</th>
                      <th className="pb-1 font-medium">Stem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cleaned
                      .split(/\s+/)
                      .filter(Boolean)
                      .map((word, i) => (
                        <tr
                          key={i}
                          className="border-t border-black/[0.05] dark:border-white/[0.05]"
                        >
                          <td className="py-0.5 pr-3 text-[#666661] dark:text-[#8e8e93]">{word}</td>
                          <td className="py-0.5 text-[#111110] dark:text-[#f4f4f5] font-medium">
                            {stems[i] ?? word}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      }
      case "transliterator": {
        const tr = nlp.feligTransliterate(inputText, transLang);
        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                Direction
              </span>
              <div className="flex items-center gap-4 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setTransLang("am")}
                  className={`cursor-pointer transition-colors ${
                    transLang === "am"
                      ? "text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4"
                      : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                  }`}
                >
                  AM &rarr; ASCII
                </button>
                <button
                  type="button"
                  onClick={() => setTransLang("en")}
                  className={`cursor-pointer transition-colors ${
                    transLang === "en"
                      ? "text-[#111110] dark:text-[#f4f4f5] underline underline-offset-4"
                      : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
                  }`}
                >
                  ASCII &rarr; AM
                </button>
              </div>
            </div>
            <div className="max-h-[190px] overflow-y-auto">
              <p className="text-xs font-mono text-[#111110] dark:text-[#f4f4f5] leading-relaxed break-all select-all">
                {tr}
              </p>
            </div>
          </div>
        );
      }
      case "stemmer": {
        const stemmed = tokens.map((word) => ({
          orig: word,
          stem: nlp.stem(word),
        }));
        return (
          <div className="space-y-3">
            <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              Lexeme Derivation
            </div>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06] max-h-[220px] overflow-y-auto pr-1">
              {stemmed.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between py-2 text-xs font-mono">
                  <span className="text-[#666661] dark:text-[#8e8e93] truncate max-w-[140px]">
                    {item.orig}
                  </span>
                  <ArrowRight size={11} className="text-[#9a9a94] dark:text-[#52525b] shrink-0" />
                  <span className="text-[#111110] dark:text-[#f4f4f5] font-medium text-right truncate max-w-[140px]">
                    {item.stem}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      }
      case "stopword": {
        const mapped = tokens.map((word) => {
          const clean = sanitize(word);
          const isStop = amPack.stopwords.includes(clean);
          return { word, isStop };
        });
        const stopCount = mapped.filter((w) => w.isStop).length;
        return (
          <div className="space-y-3">
            <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              {stopCount} stopwords detected
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-2 max-h-[210px] overflow-y-auto pr-1 font-mono text-xs">
              {mapped.map((item, idx) => (
                <span
                  key={idx}
                  className={
                    item.isStop
                      ? "line-through text-[#9a9a94] dark:text-[#52525b]"
                      : "text-[#111110] dark:text-[#f4f4f5]"
                  }
                >
                  {item.word}
                </span>
              ))}
            </div>
          </div>
        );
      }
      case "lexical": {
        const abbs = tokens
          .map((word) => {
            const clean = sanitize(word);
            const expansion = (amPack.tokenization as any)?.exceptions?.[clean];
            return {
              orig: word,
              expanded: expansion ? expansion.join(" ") : null,
            };
          })
          .filter((item) => item.expanded !== null);
        return (
          <div className="space-y-3">
            <div className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
              Abbreviation Expansion
            </div>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06] max-h-[200px] overflow-y-auto pr-1">
              {abbs.length > 0 ? (
                abbs.map((abbr, i) => (
                  <div key={i} className="flex items-center gap-3 py-2 text-xs font-mono">
                    <span className="text-[#666661] dark:text-[#8e8e93]">{abbr.orig}</span>
                    <span className="text-[#9a9a94] dark:text-[#52525b]">&rarr;</span>
                    <span className="text-[#111110] dark:text-[#f4f4f5] font-medium">
                      {abbr.expanded}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs font-mono text-[#9a9a94] dark:text-[#52525b] py-6">
                  No abbreviations detected in current input.
                </p>
              )}
            </div>
          </div>
        );
      }
      case "engine": {
        const isWasmSupported = !!(nlp as any).wasmNormalizer;
        const speedup = jsResult && wasmResult ? jsResult.time / wasmResult.time : null;

        return (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-black/[0.08] dark:border-white/[0.08] pb-3">
              <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
                Runtime Comparison
              </span>
              <span className="text-[10px] font-mono text-[#666661] dark:text-[#8e8e93]">
                {isWasmSupported ? "WASM Ready" : "JS Fallback"}
              </span>
            </div>

            {jsResult && wasmResult ? (
              <div className="space-y-4">
                <p className="text-xs text-[#111110] dark:text-[#f4f4f5] font-medium">
                  {speedup! > 1
                    ? `WASM is ${speedup!.toFixed(2)}x faster on this input.`
                    : `JS is ${(1 / speedup!).toFixed(2)}x faster on this short input.`}
                </p>

                <div className="space-y-3 font-mono text-xs">
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#666661] dark:text-[#8e8e93]">JavaScript</span>
                      <span className="text-[#111110] dark:text-[#f4f4f5]">
                        {jsResult.ops.toLocaleString()} ops/s ({jsResult.time.toFixed(1)} &mu;s)
                      </span>
                    </div>
                    <div className="h-[2px] bg-black/[0.08] dark:bg-white/[0.08]">
                      <div
                        className="h-full bg-[#666661] dark:bg-[#8e8e93]"
                        style={{
                          width: `${Math.min(100, (jsResult.ops / Math.max(jsResult.ops, wasmResult.ops)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#666661] dark:text-[#8e8e93]">Rust WASM</span>
                      <span className="text-[#111110] dark:text-[#f4f4f5]">
                        {wasmResult.ops.toLocaleString()} ops/s ({wasmResult.time.toFixed(1)} &mu;s)
                      </span>
                    </div>
                    <div className="h-[2px] bg-black/[0.08] dark:bg-white/[0.08]">
                      <div
                        className="h-full bg-[#111110] dark:bg-[#f4f4f5]"
                        style={{
                          width: `${Math.min(100, (wasmResult.ops / Math.max(jsResult.ops, wasmResult.ops)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={runClientBenchmark}
                  disabled={benchmarking}
                  className="text-xs font-mono text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] underline underline-offset-4 cursor-pointer disabled:opacity-50"
                >
                  {benchmarking ? "Running..." : "Re-run benchmark"}
                </button>
              </div>
            ) : benchmarking ? (
              <p className="text-xs font-mono text-[#9a9a94] dark:text-[#52525b] py-8">
                Running 2,000 normalization loops...
              </p>
            ) : (
              <div className="space-y-4 py-2">
                <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
                  Compare pure JavaScript execution against the compiled Rust WebAssembly engine on
                  your current input text.
                </p>
                <button
                  type="button"
                  onClick={runClientBenchmark}
                  className="px-3.5 py-1.5 rounded text-xs font-medium bg-[#111110] text-[#fafaf9] dark:bg-[#f4f4f5] dark:text-[#080809] hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Run live benchmark
                </button>
              </div>
            )}
          </div>
        );
      }
    }
  };

  return (
    <div className="border-y border-black/[0.09] dark:border-white/[0.09] flex flex-col lg:flex-row">
      {/* Module Switcher */}
      <div className="w-full lg:w-48 border-b lg:border-b-0 lg:border-r border-black/[0.08] dark:border-white/[0.08] py-3 lg:py-5 lg:pr-5 flex flex-row lg:flex-col gap-1 overflow-x-auto shrink-0 scrollbar-none">
        {previewTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1.5 text-left transition-colors shrink-0 cursor-pointer text-[13px] ${
                active
                  ? "text-[#111110] dark:text-[#f4f4f5] font-medium"
                  : "text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
              }`}
            >
              {active ? `— ${tab.label}` : tab.label}
            </button>
          );
        })}
      </div>

      {/* Interactive Split */}
      <div className="flex-1 flex flex-col md:flex-row min-w-0">
        {/* Input */}
        <div className="flex-1 py-5 md:px-6 flex flex-col border-b md:border-b-0 md:border-r border-black/[0.08] dark:border-white/[0.08]">
          <div className="flex items-center justify-between mb-3 text-[10px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
            <span>Input</span>
            <span>{inputText.length} chars</span>
          </div>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="w-full flex-1 min-h-[140px] bg-transparent border-none outline-none resize-none text-sm text-[#111110] dark:text-[#f4f4f5] leading-relaxed placeholder-[#9a9a94]"
            placeholder="Type Amharic text here..."
            spellCheck={false}
          />
          <div className="border-t border-black/[0.08] dark:border-white/[0.08] pt-3 mt-4 flex items-center justify-between text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b]">
            <span>pack: am</span>
            <span>{amPack.stopwords.length} stopwords</span>
          </div>
        </div>

        {/* Output + Code */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex-1 py-5 md:pl-6 border-b border-black/[0.08] dark:border-white/[0.08] overflow-y-auto min-h-[220px] max-h-[300px]">
            {renderActiveVisualizer()}
          </div>

          <div className="py-4 md:pl-6 font-mono text-[11px] text-[#666661] dark:text-[#8e8e93] relative">
            <button
              type="button"
              onClick={() => copyCode(codeSnippets[activeTab])}
              className="absolute top-3 right-0 p-1 text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer"
              aria-label="Copy module code"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            <pre className="overflow-x-auto leading-relaxed select-all pr-6">
              <code>{codeSnippets[activeTab]}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
