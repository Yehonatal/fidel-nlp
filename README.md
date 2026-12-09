<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./Fidel-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="./Fidel.png" />
    <img height="140" src="./Fidel.png" alt="Fidel NLP logo" />
  </picture>
</p>


<p align="center">
  The most comprehensive, schema-driven NLP pre-processing framework for Amharic — built by Fidel Tools.
</p>

<p align="center">
  <a href="https://fidel-nlp.vercel.app/">Website</a> · 
  <a href="https://github.com/Yehonatal/fidel-tools/issues">Issues</a> · 
  <a href="https://github.com/Yehonatal/fidel-tools/blob/main/CONTRIBUTING.md">Contributing</a>
</p>

<p align="center">
  <a href="https://github.com/Yehonatal/fidel-tools/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <a href="https://www.npmjs.com/package/@fidel-tools/core"><img src="https://img.shields.io/npm/v/@fidel-tools/core.svg" alt="NPM Version" /></a>
  <a href="https://pypi.org/project/fidel-tools/"><img src="https://img.shields.io/pypi/v/fidel-tools" alt="PyPI Version" /></a>
  <a href="https://fidel-nlp.vercel.app/"><img src="https://img.shields.io/badge/demo-live-brightgreen.svg" alt="Live Demo" /></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/maintained%20with-pnpm-ff69b4.svg" alt="pnpm" /></a>
</p>

---

## What is Fidel NLP?

Fidel NLP (by Fidel Tools) is a modular, schema-driven pre-processing and Natural Language Processing (NLP) toolkit designed specifically for Amharic and other Ethiopic script text. It provides high-performance components out of the box including character normalization, sentence boundary tokenization, prefix-aware stopword removal, light stemming, and bidirectional transliteration.

Natural Language Processing in the Ethiopic ecosystem is a half-solved problem. Most implementations require hardcoded, unconfigurable logic and suffer from low accuracy. We believe developers deserve a production-grade, highly customizable solution hence, **Fidel NLP**.

---

## Packages

Fidel NLP is managed as a monorepo workspace. Check the individual package directories and their respective changelogs:

| Package | Description | Version | Changelog |
| :--- | :--- | :--- | :--- |
| [`@fidel-tools/core`](./packages/core) | Core processing pipeline and NLP engine | `0.4.0` | [Changelog](./packages/core/CHANGELOG.md) |
| [`@fidel-tools/lang-am`](./packages/lang-am) | Amharic language pack & schema configurations | `0.4.0` | [Changelog](./packages/lang-am/CHANGELOG.md) |
| [`@fidel-tools/validate-pack`](./packages/validate-pack) | CLI tool to validate & fix language packs | `0.4.0` | [Changelog](./packages/validate-pack/CHANGELOG.md) |
| [`fidel-tools` (Python)](./packages/py-fidel-tools) | Python bindings for the core native Rust engine | `0.4.0` | [README](./packages/py-fidel-tools/README.md) |

---

## Quick Start

### Installation

**Node.js**:
```bash
pnpm add @fidel-tools/core @fidel-tools/lang-am
```

**Python**:
```bash
pip install fidel-tools
```

### Usage

**Node.js**:
```typescript
import { Pipeline } from '@fidel-tools/core'
import amPack from '@fidel-tools/lang-am'

const nlp = new Pipeline(amPack)

// Normalize homophones and gemination (labialized glyphs preserved by default)
const text = nlp.normalize("ሐኪም ኀይሉ በልቷልልል!")
console.log(text) // "ሀኪም ሀይሉ በልቷል!"

// Remove stopwords without leaving orphaned affixes
const cleaned = nlp.removeStopwords("ያወጣውን የተጨማሪ እሴት")
console.log(cleaned) // "ያወጣውን የተጨማሪ እሴት"

// Stem Amharic words
const stem = nlp.stem("ልጆቻቸውን")
console.log(stem) // "ልጅ"
```

**Python**:
```python
import fidel_tools as fidel

# Load Amharic language pack
am_pack = fidel.get_amharic_pack()

# Initialize pipeline
nlp = fidel.Pipeline(am_pack)

# Normalize homophones and gemination (labialized glyphs preserved by default)
text = nlp.normalize("ሐኪም ኀይሉ በልቷልልል!")
print(text)  # "ሀኪም ሀይሉ በልቷል!"

# Remove stopwords without leaving orphaned affixes
cleaned = nlp.remove_stopwords("ያወጣውን የተጨማሪ እሴት")
print(cleaned)  # "ያወጣውን የተጨማሪ እሴት"

# Stem Amharic words
stem = nlp.stem("ልጆቻቸውን")
print(stem)  # "ልጅ"
```

---

## Performance & Benchmarks

> [!NOTE]
> **Experimental Modules**: `analyzeSentiment` / `analyze_sentiment` is currently **experimental** (lexicon-based, not yet benchmarked on a large annotated corpus). See [docs/limitations.md](./docs/limitations.md) for details.

Fidel NLP prioritizes execution speed and scalability. We measure throughput and latencies across three different target environments: pure JavaScript, compiled WebAssembly (Rust), and native Python bindings (via PyO3).

### Processing Throughput (ops/sec)

Benchmarks evaluated on standard medium-length paragraphs (~200 characters):

| Environment | Language / Tech | Throughput | Average Latency | Speedup |
| :--- | :--- | :--- | :--- | :--- |
| **Python Package** | Python + PyO3 Native | ~106,400 ops/s | ~9.39 μs | **2.54x** (Fastest) |
| **WASM Engine** | Node.js + WebAssembly | ~63,500 ops/s | ~14.65 μs | **1.52x** |
| **JS Fallback** | Pure JavaScript | ~41,900 ops/s | ~18.89 μs | Baseline (1.00x) |

*For complete performance percentiles (p50, p95, p99), category breakdowns, and linguistic accuracy benchmarks, please refer to the detailed [BENCHMARKS.md](BENCHMARKS.md) report.*

---

## Production Deployment Notes

### Rate Limiter Limitation
The built-in rate limiter (`apps/api/src/middleware/rateLimiter.ts`) stores request counters in an in-memory Javascript store. While perfectly sufficient for single-instance applications or local testing, this state is volatile and resets on server restarts. If you are deploying the API across multiple distributed instances, it is recommended to refactor the memory store in `rateLimiter.ts` to utilize a shared cache database like Redis.

---

## Contribution

Fidel NLP is free and open-source software licensed under the [MIT License](LICENSE). You can support the project by:

- Contributing features, fixes, or new language packs. Read our [Contributing Guide](CONTRIBUTING.md).
- Opening [issues](https://github.com/Yehonatal/fidel-tools/issues) or submitting feature requests.

---

## Academic References

The processing logic draws on academic foundations in Ethiopic NLP:

- [Girma Neshir Alemneh. “Amharic Light Stemmer”. ResearchGate. Sep 2020.](https://www.researchgate.net/publication/344285263_Amharic_Light_Stemmer)
- [Genet Mezemir Fikremariam. “Automatic Stemming for Amharic text: An experiment using successor variety approach”. AAU. Jan 2009.](http://etd.aau.edu.et/bitstream/handle/123456789/14590/Genet%20Mezemir.pdf?sequence=1&isAllowed=y)
- [Tessema Mindaye Mengistu. “Design and Implementation of Amharic Search Engine”. ResearchGate. August 2007.](https://www.researchgate.net/publication/323384408_Design_and_Implementation_of_Amharic_Search_Engine)
- [Yitna Firdyiwek and Daniel Yaqob. “The System for Ethiopic Representation in ASCII”. ResearchGate. Jan 1997.](https://www.researchgate.net/publication/2682324_The_System_for_Ethiopic_Representation_in_ASCII)
