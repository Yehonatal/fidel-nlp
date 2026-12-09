# @fidel-tools/core

<p align="center">
  The core NLP pipeline and text preprocessing engine for <strong>Fidel NLP</strong> (by Fidel Tools) — Amharic and Ethiopic script processing.
</p>

<p align="center">
  <a href="https://fidel-nlp.vercel.app/"><img src="https://img.shields.io/badge/docs-fidel--nlp-black.svg" alt="Docs" /></a>
  <a href="https://github.com/Yehonatal/fidel-nlp/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <a href="https://www.npmjs.com/package/@fidel-tools/core"><img src="https://img.shields.io/npm/v/@fidel-tools/core.svg" alt="NPM Version" /></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/maintained%20with-pnpm-ff69b4.svg" alt="pnpm" /></a>
</p>

---

## Overview

`@fidel-tools/core` provides the primary processing pipeline for Amharic NLP. It coordinates normalization, sentence and word tokenization, Ethiopic numeral conversion, stopword removal, light stemming, transliteration, and indexing. When `@fidel-tools/core-native` WebAssembly is initialized, `Pipeline` delegates normalization, transliteration, sentence tokenization, lexical analysis, and stemming to compiled Rust with transparent JavaScript fallback.

---

## Features

- **Unified Pipeline**: Simple class interface (`Pipeline.process`) and individual stage methods.
- **Text Normalization**: Standardizes homophones, expands labialized strings, and collapses character geminations with cached regexes and `normalizeBatch`.
- **Sentence & Word Tokenization**: Sentence boundary splitting (`sentenceTokenize`) and abbreviation-aware word tokenization (`wordTokenize`) supporting hulet neteb (`፡`).
- **Ethiopic Numeral Conversion**: Compound Ge'ez numeral parsing (`convertNumbers`, `ethiopicToArabicNumber`, e.g., `፲፱፻፹፯` -> `1987`).
- **Stopword Removal**: Morphology-aware filtering with configurable `stopword_affixes`.
- **Light Stemming**: Rule-based affix removal with `-a` vowel-restoration and protected root guards (95.60% benchmark accuracy).
- **Bidirectional Transliteration**: Supports both Felig and deprecated SERA ASCII schemas.
- **Sentiment Analysis (Experimental)**: Schema-driven, negation-aware lexicon sentiment analysis (`analyzeSentiment`). Experimental — not yet benchmarked on a large annotated corpus.
- **Indexing & Term Weighting**: Homophone-normalized `O(1)` posting accumulation and guarded TF-IDF calculation.

---

## Installation

```bash
pnpm add @fidel-tools/core @fidel-tools/lang-am
```

---

## Quick Start

### 1. Unified Pipeline

```typescript
import { Pipeline } from '@fidel-tools/core';
import amPack from '@fidel-tools/lang-am';

const nlp = new Pipeline(amPack);

const normalized = nlp.normalize("ሐኪም ኀይሉ በልቷልልል!");
const words = nlp.wordTokenize("በ2016 ዓ.ም. ት/ቤት ሄዱ።");
const arabic = nlp.convertNumbers("በ፲፱፻፹፯ ዓ.ም. ፪፼ ብር");
const stem = nlp.stem("ልጆቻቸውን");
const clean = nlp.removeStopwords("ያወጣውን የተጨማሪ እሴት");
const full = nlp.process("ሐኪም ኀይሉ እና ፳፫ ልጆቻቸውን", { convertNumbers: true });
```

### 2. Functional API

You can also import and use individual processing functions directly.

```typescript
import { normalize, wordTokenize, convertNumbers, removeStopwords, stem } from '@fidel-tools/core';
import amPack from '@fidel-tools/lang-am';

const text = normalize("ሐኪም ኀይሉ", amPack);
const tokens = wordTokenize("ት/ቤት፡ ሰላም።", amPack);
const nums = convertNumbers("፳፫", amPack);
const clean = removeStopwords("በመሆኑም ትምህርት", amPack);
const root = stem("ልጆች", amPack);
```

---

## API Reference

### `Pipeline`
Unified preprocessing context.

- `constructor(pack: LanguagePack)`: Initializes the pipeline with a language pack configuration and WASM native engines.
- `isNativeEnabled: boolean`: Indicates whether the `@fidel-tools/core-native` WASM engine is active.
- `normalize(text: string): string`: Normalizes characters and collapses geminations.
- `normalizeBatch(texts: string[]): string[]`: Batch-normalizes strings across a single WASM boundary call.
- `sentenceTokenize(text: string): string[]`: Tokenizes text into sentences.
- `wordTokenize(text: string): string[]`: Tokenizes text into words while preserving abbreviations and decimals.
- `convertNumbers(text: string): string`: Converts Ethiopic numerals in text to Arabic numbers.
- `analyzeSentiment(text: string): SentimentResult`: *(Experimental)* Lexicon-based, negation-aware sentiment scoring.
- `stem(word: string): string`: Extracts the base form of an Amharic word.
- `removeStopwords(corpus: string): string`: Strips stopwords using boundary and affix rules.
- `lexAnalyze(corpus: string): string`: Standardizes text, expands abbreviations, and strips punctuation/numbers.
- `feligTransliterate(word: string, lang: 'am' | 'en'): string`: Transliterates to/from English using the Felig scheme.
- `process(text: string, options?: ProcessOptions): ProcessResult`: Runs a configurable end-to-end preprocessing pipeline.
- `indexDocuments(docs: Array<{ id: string, content: string }>): DocIndexData`: Builds a normalized term-frequency index of document corpora.
- `indexQuery(query: string): QueryIndexData`: Indexes search query strings.
- `weighTerms(index: DocIndexData | QueryIndexData, type: 'doc' | 'query'): DocWeightedTerms | QueryWeightedTerms`: Calculates TF-IDF weights on indexes.

---

## Performance

With `@fidel-tools/core-native` WASM acceleration on medium paragraphs (~200 chars):
- **WASM Engine**: ~63,500 ops/s (~14.65 μs p50) — **1.52x** speedup compared to pure JS.
- **JS Fallback**: ~41,900 ops/s (~18.89 μs p50) — Baseline.

---

## License

Part of [Fidel NLP](https://fidel-nlp.vercel.app/) by Fidel Tools ([GitHub](https://github.com/Yehonatal/fidel-nlp)). Licensed under the [MIT License](https://github.com/Yehonatal/fidel-nlp/blob/main/LICENSE).
