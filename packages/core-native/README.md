# @fidel-tools/core-native

<p align="center">
  The high-performance, WebAssembly-compiled Rust core engine for <strong>Fidel NLP</strong> (by Fidel Tools).
</p>

<p align="center">
  <a href="https://fidel-nlp.vercel.app/"><img src="https://img.shields.io/badge/docs-fidel--nlp-black.svg" alt="Docs" /></a>
  <a href="https://github.com/Yehonatal/fidel-nlp/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <a href="https://www.npmjs.com/package/@fidel-tools/core-native"><img src="https://img.shields.io/npm/v/@fidel-tools/core-native.svg" alt="NPM Version" /></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/maintained%20with-pnpm-ff69b4.svg" alt="pnpm" /></a>
</p>

---

## Overview

`@fidel-tools/core-native` is the WebAssembly-compiled Rust core engine for the Fidel NLP (by Fidel Tools) Amharic NLP suite. It features an inlined base64 WASM binary, eliminating external asset loading or complex bundler configuration, and powers both Node.js/browsers (`wasm-bindgen`) and Python (`PyO3`).

---

## Features

- **5 Native Rust NLP Engines**: `WasmNormalizer` (including `normalize_batch`), `WasmTransliterator`, `WasmSentenceTokenizer`, `WasmLexicalAnalyzer`, and `WasmStemmer`.
- **Deterministic Canonical Lookup**: Uses `BTreeMap`-ordered reverse lookup in `Transliterator` for 1:1 parity with TypeScript and Python.
- **Inlined WASM Binary**: Encodes the WASM binary directly in the JS bundle to bypass static asset hosting.
- **Dual ESM and CommonJS Bundles**: Built with TypeScript declarations for both modern imports and CommonJS `require`.

---

## Installation

```bash
pnpm add @fidel-tools/core-native
```

---

## Quick Start

Initialize the WebAssembly module once before instantiating native classes.

### ES Modules / TypeScript

```typescript
import { initCoreNative, WasmNormalizer, WasmStemmer } from '@fidel-tools/core-native';

initCoreNative();

const normalizer = new WasmNormalizer(
  { "ሀ": "ሃ", "ሐ": "ሃ" },
  { "ሏ": "ሉዋ" },
  2
);

console.log(normalizer.normalize("ሐኪም በልቷልልል!"));
// "ሃኪም በልቱዋልል!"
console.log(normalizer.normalize_batch(["ሐኪም", "ሏ"]));
// ["ሃኪም", "ሉዋ"]
```

### CommonJS (Node.js)

```javascript
const { initCoreNative, WasmNormalizer } = require('@fidel-tools/core-native');

initCoreNative();

const normalizer = new WasmNormalizer({ "ሀ": "ሃ" }, { "ሏ": "ሉዋ" }, 2);
console.log(normalizer.normalize("ሀሁሏ")); // "ሃሁሉዋ"
```

---

## API Reference

- `initCoreNative()` / `initNormalizer()`: Initializes the inlined WASM binary synchronously (safe to call multiple times).
- `WasmNormalizer(charMap, labializedMap, geminationThreshold)`: `normalize(text)` and `normalize_batch(texts)`.
- `WasmTransliterator(lookupMap, charMap?)`: `to_latin(text)` and `from_latin(text)`.
- `WasmSentenceTokenizer(sentenceBoundaries, exceptionKeys)`: `tokenize(text)`.
- `WasmLexicalAnalyzer(exceptions)`: `analyze(corpus)`.
- `WasmStemmer(prefixes, suffixes, protectedWords, feligMap, charMap?)`: `stem(word)`.

---

## Performance

- **WASM Engine**: ~63,500 ops/s (~14.65 μs p50 on medium paragraphs) — **1.52x** speedup compared to JS baseline.
- **JS Fallback**: ~41,900 ops/s (~18.89 μs p50).

For detailed metrics, refer to the main [BENCHMARKS.md](https://github.com/Yehonatal/fidel-nlp/blob/main/BENCHMARKS.md) and [live benchmarks](https://fidel-nlp.vercel.app/benchmarks).

---

## License

Part of [Fidel NLP](https://fidel-nlp.vercel.app/) by Fidel Tools ([GitHub](https://github.com/Yehonatal/fidel-nlp)). Licensed under the [MIT License](https://github.com/Yehonatal/fidel-nlp/blob/main/LICENSE).
