import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function LimitationsPage() {
  return (
    <div className="max-w-4xl mx-auto px-6 sm:px-10 py-16 space-y-10">
      <div className="space-y-4">
        <Link
          href="/docs"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Docs
        </Link>
        <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b]">
          Transparency &amp; Known Bounds
        </p>
        <h1 className="text-3xl sm:text-4xl font-medium tracking-[-0.03em] text-[#111110] dark:text-[#f4f4f5]">
          Known Limitations
        </h1>
        <p className="text-[15px] text-[#666661] dark:text-[#8e8e93] leading-[1.65]">
          This page documents the known behavioral bounds and non-injective edge cases of Fidel
          NLP so you can integrate it with accurate expectations.
        </p>
      </div>

      <section className="space-y-3 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0d0d0f] p-6">
        <h2 className="text-base font-medium text-[#111110] dark:text-[#f4f4f5]">
          1. Transliteration (Felig &amp; SERA) Is Not Fully Lossless for Homophones
        </h2>
        <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
          Amharic contains multiple Ethiopic consonant families that share identical phonetic
          realizations. Because ASCII SERA and Felig represent pronunciation rather than glyph
          identity, reverse transliteration (<code className="font-mono">fromLatin</code>) cannot
          recover the original non-canonical glyph:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-xs text-[#666661] dark:text-[#8e8e93]">
          <li>
            <strong>h-homophones</strong> (<code className="font-mono">ሀ, ሐ, ኀ</code> and 4th-order{" "}
            <code className="font-mono">ሃ, ሓ, ኃ</code>) collapse to <code className="font-mono">he</code> /{" "}
            <code className="font-mono">ha</code> and round-trip back to canonical{" "}
            <code className="font-mono">ሀ / ሃ</code>.
          </li>
          <li>
            <strong>s-homophones</strong> (<code className="font-mono">ሰ</code> vs{" "}
            <code className="font-mono">ሠ</code>) round-trip to <code className="font-mono">ሰ</code>.
          </li>
          <li>
            <strong>Glottal/pharyngeal stops</strong> (<code className="font-mono">አ, ኣ, ዐ, ዓ</code>)
            round-trip to canonical <code className="font-mono">አ</code>.
          </li>
          <li>
            <strong>Ts-homophones</strong> (<code className="font-mono">ጸ</code> vs{" "}
            <code className="font-mono">ፀ</code>) round-trip to <code className="font-mono">ጸ</code>.
          </li>
        </ul>
        <p className="text-xs text-[#9a9a94] dark:text-[#52525b]">
          All injective Ethiopic codepoints (including 1st–7th orders and labialized forms{" "}
          <code className="font-mono">ቈ, ኰ, ጐ</code>) are verified for exact round-trip parity in{" "}
          <code className="font-mono">packages/core/tests/transliterator.test.js</code>.
        </p>
      </section>

      <section className="space-y-3 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0d0d0f] p-6">
        <h2 className="text-base font-medium text-[#111110] dark:text-[#f4f4f5]">
          2. Sentiment Analysis (Experimental)
        </h2>
        <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
          The lexicon-based sentiment analyzer (<code className="font-mono">analyzeSentiment</code>{" "}
          / <code className="font-mono">analyze_sentiment</code>) is{" "}
          <strong>experimental</strong>. It relies on a curated Amharic polarity lexicon, 3-token
          trailing negation windowing, 2-token TTL decay, and consonant-skeleton matching for
          conjugated negative verbs rather than a trained contextual model. Do not rely on it for
          high-stakes classification without domain evaluation.
        </p>
      </section>

      <section className="space-y-3 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0d0d0f] p-6">
        <h2 className="text-base font-medium text-[#111110] dark:text-[#f4f4f5]">
          3. Light Stemmer Scope &amp; Irregular Morphology
        </h2>
        <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
          The stemmer defaults to <code className="font-mono">mode: &quot;light&quot;</code>,
          prioritizing search precision and avoiding over-stripping of uninflected roots (such as{" "}
          <code className="font-mono">አዲስ</code>, <code className="font-mono">ከተማ</code>,{" "}
          <code className="font-mono">መኪና</code>, <code className="font-mono">ጊዜ</code>). On 201
          held-out real inflected words in <code className="font-mono">benchmark/data/gold_stems.json</code>
          , overall accuracy is measured honestly without synthetic affix concatenation; irregular
          Ge&apos;ez broken plurals (e.g. <code className="font-mono">መጽሐፍት</code>) and complex
          templatic verb derivations remain areas for future morphological lexicon expansion.
        </p>
      </section>

      <section className="space-y-3 rounded border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#0d0d0f] p-6">
        <h2 className="text-base font-medium text-[#111110] dark:text-[#f4f4f5]">
          4. Language Support Roadmap
        </h2>
        <p className="text-xs text-[#666661] dark:text-[#8e8e93] leading-relaxed">
          Only Amharic (<code className="font-mono">@fidel-tools/lang-am</code>) is currently
          shipped and conformance-tested. Tigrinya, Ge&apos;ez, and Oromo (which is primarily written
          in Latin script / Qubee) are on the roadmap.
        </p>
      </section>
    </div>
  );
}
