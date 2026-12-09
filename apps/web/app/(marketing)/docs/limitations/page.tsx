import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

export default function LimitationsPage() {
  return (
    <main className="max-w-5xl mx-auto px-6 sm:px-10 py-16 sm:py-24">
      <div className="flex flex-col lg:flex-row gap-14 lg:gap-16 items-start">
        {/* Left Sticky Rail */}
        <div className="lg:w-[32%] lg:sticky lg:top-24 space-y-6">
          <div className="space-y-3">
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Docs</span>
            </Link>
            <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] block">
              Known Limitations
            </span>
            <h1 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5] leading-[1.1]">
              Behavioral bounds &amp; edge cases.
            </h1>
            <p className="text-sm text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              This page documents non-injective script mappings, experimental modules, and stemmer
              scope so you can integrate Fidel NLP with accurate expectations.
            </p>
          </div>

          <div className="border-t border-black/[0.09] dark:border-white/[0.09] pt-5 space-y-2 text-xs font-mono text-[#9a9a94] dark:text-[#52525b]">
            <div>Scope: @fidel-tools/lang-am v0.4.0</div>
            <div>
              Benchmarks:{" "}
              <Link
                href="/benchmarks"
                className="text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] inline-flex items-center gap-0.5 transition-colors"
              >
                <span>View held-out results</span>
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            </div>
            <div>
              Source:{" "}
              <a
                href="https://github.com/Yehonatal/fidel-nlp/blob/main/docs/limitations.md"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] inline-flex items-center gap-0.5 transition-colors"
              >
                <span>docs/limitations.md</span>
                <ArrowUpRight className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>

        {/* Right Editorial Column */}
        <div className="lg:w-[68%] border-y border-black/[0.09] dark:border-white/[0.09] divide-y divide-black/[0.09] dark:divide-white/[0.09]">
          <article className="py-10 first:pt-8 space-y-3">
            <h2 className="text-base font-medium text-[#111110] dark:text-[#f4f4f5]">
              1. Transliteration (Felig &amp; SERA) Is Not Fully Lossless for Homophones
            </h2>
            <p className="text-[13px] text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              Amharic contains multiple Ethiopic consonant families that share identical phonetic
              realizations. Because ASCII SERA and Felig represent pronunciation rather than glyph
              identity, reverse transliteration (<code className="font-mono">fromLatin</code>) cannot
              recover the original non-canonical glyph:
            </p>
            <ul className="space-y-2 text-[13px] text-[#666661] dark:text-[#8e8e93]">
              <li className="flex items-baseline gap-2.5 leading-relaxed">
                <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                <span>
                  <strong className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                    h-homophones
                  </strong>{" "}
                  (<code className="font-mono">ሀ, ሐ, ኀ</code> and 4th-order{" "}
                  <code className="font-mono">ሃ, ሓ, ኃ</code>) collapse to{" "}
                  <code className="font-mono">he</code> / <code className="font-mono">ha</code> and
                  round-trip back to canonical <code className="font-mono">ሀ / ሃ</code>.
                </span>
              </li>
              <li className="flex items-baseline gap-2.5 leading-relaxed">
                <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                <span>
                  <strong className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                    s-homophones
                  </strong>{" "}
                  (<code className="font-mono">ሰ</code> vs <code className="font-mono">ሠ</code>)
                  round-trip to <code className="font-mono">ሰ</code>.
                </span>
              </li>
              <li className="flex items-baseline gap-2.5 leading-relaxed">
                <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                <span>
                  <strong className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                    Glottal/pharyngeal stops
                  </strong>{" "}
                  (<code className="font-mono">አ, ኣ, ዐ, ዓ</code>) round-trip to canonical{" "}
                  <code className="font-mono">አ</code>.
                </span>
              </li>
              <li className="flex items-baseline gap-2.5 leading-relaxed">
                <span className="text-[#9a9a94] dark:text-[#52525b] shrink-0">&mdash;</span>
                <span>
                  <strong className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                    Ts-homophones
                  </strong>{" "}
                  (<code className="font-mono">ጸ</code> vs <code className="font-mono">ፀ</code>)
                  round-trip to <code className="font-mono">ጸ</code>.
                </span>
              </li>
            </ul>
            <p className="text-xs text-[#9a9a94] dark:text-[#52525b] pt-1">
              All injective Ethiopic codepoints (including 1st–7th orders and labialized forms{" "}
              <code className="font-mono">ቈ, ኰ, ጐ</code>) are verified for exact round-trip parity
              in <code className="font-mono">packages/core/tests/transliterator.test.js</code>.
            </p>
          </article>

          <article className="py-10 space-y-3">
            <h2 className="text-base font-medium text-[#111110] dark:text-[#f4f4f5]">
              2. Sentiment Analysis (Experimental)
            </h2>
            <p className="text-[13px] text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              The lexicon-based sentiment analyzer (
              <code className="font-mono">analyzeSentiment</code> /{" "}
              <code className="font-mono">analyze_sentiment</code>) is{" "}
              <strong className="font-medium text-[#111110] dark:text-[#f4f4f5]">
                experimental
              </strong>
              . It relies on a curated Amharic polarity lexicon, 3-token trailing negation
              windowing, 2-token TTL decay, and consonant-skeleton matching for conjugated negative
              verbs rather than a trained contextual model. Do not rely on it for high-stakes
              classification without domain evaluation.
            </p>
          </article>

          <article className="py-10 space-y-3">
            <h2 className="text-base font-medium text-[#111110] dark:text-[#f4f4f5]">
              3. Light Stemmer Scope &amp; Irregular Morphology
            </h2>
            <p className="text-[13px] text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              The stemmer defaults to <code className="font-mono">mode: &quot;light&quot;</code>,
              prioritizing search precision and avoiding over-stripping of uninflected roots (such
              as <code className="font-mono">አዲስ</code>, <code className="font-mono">ከተማ</code>,{" "}
              <code className="font-mono">መኪና</code>, <code className="font-mono">ጊዜ</code>). On
              201 held-out real inflected words in{" "}
              <code className="font-mono">benchmark/data/gold_stems.json</code>, overall accuracy is
              measured honestly without synthetic affix concatenation; irregular Ge&apos;ez broken
              plurals (e.g. <code className="font-mono">መጽሐፍት</code>) and complex templatic verb
              derivations remain areas for future morphological lexicon expansion.
            </p>
          </article>

          <article className="py-10 last:pb-8 space-y-3">
            <h2 className="text-base font-medium text-[#111110] dark:text-[#f4f4f5]">
              4. Language Support Roadmap
            </h2>
            <p className="text-[13px] text-[#666661] dark:text-[#8e8e93] leading-relaxed">
              Only Amharic (<code className="font-mono">@fidel-tools/lang-am</code>) is currently
              shipped and conformance-tested. Tigrinya, Ge&apos;ez, and Oromo (which is primarily
              written in Latin script / Qubee) are on the roadmap.
            </p>
          </article>
        </div>
      </div>
    </main>
  );
}
