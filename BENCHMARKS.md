# Fidel Tools Performance & Accuracy Benchmarks

This page documents the held-out accuracy, search recall, and throughput/latency benchmarks of the Fidel Tools Amharic preprocessing engine.

*Regenerated dynamically by [benchmark/run-all.js](./benchmark/run-all.js).*

## System Environment & Methodology
- **OS**: Linux 7.3.6-300.fc45.x86_64 (x64)
- **Processor**: 11th Gen Intel(R) Core(TM) i5-1155G7 @ 2.50GHz (8 cores)
- **Node.js**: v22.23.1
- **Python**: 3.15.2 (PyO3 native Rust extension: enabled)
- **Rust**: rustc 1.96.1 (31fca3adb 2026-06-26)
- **Evaluation split**: Held-out `benchmark/data/test/` (340 real inflected words in `gold_stems.json`, 0 owner-verified so far; 40% dev / 60% test)
- **Speed warm-up**: 500 iterations per payload size
- **Speed run counts**: Short = 10000, Medium = 5000, Large = 1000

## Headline Accuracy (Overall Held-Out Test Set)

| Component | Metric | Overall Score | Baseline (No-Op) | Test Size |
| --- | --- | :---: | :---: | :---: |
| **Normalizer** | Exact Match | **96.67%** | 40.00% | 30 sentences |
| **Sentence Tokenizer** | Boundary F1 | **90.91%** | — | 12 passages |
| **Light Stemmer** | Root Match | **67.16%** | 23.38% | 201 real inflected words |
| **Stopword Remover** | Token Precision | **100.00%** | — | 25 checks |
| **Transliterator (Felig)** | Injective Round-Trip | **88.89%** | — | 9 words |
| **Word Tokenizer** | Token F1 | **100.00%** | — | 4 sentences |
| **Sentiment *(Experimental)*** | Macro F1 | **100.00%** | — | 18 sentences |

## Search Recall Benchmark
Evaluated on 10 Amharic documents and 10 queries containing Ethiopic homophone variants (`ሐ/ሃ`, `ኀ/ሃ`, `ፀ/ጸ`, `ሠ/ሰ`, `ዓ/አ`) and inflected forms.

| Pipeline | Macro Recall | Gain |
| --- | :---: | :---: |
| **Without Fidel Tools** (exact raw token match) | 10.00% | — |
| **With Fidel Tools** (normalize + stopword + stem) | **90.00%** | **+80.00%** |

## Slice Breakdowns

### 1. Normalization Slices
- **Homophones Mapping**: 100.00% (12/12)
- **Labialization Preservation (opt-in off by default)**: 100.00% (6/6)
- **Gemination Collapse (3+ → 1)**: 83.33% (5/6)
- **Clean Text**: 100.00% (6/6)

### 2. Stemming Slices
- **Regular Affixes (Nouns & Verbs)**: 61.54% (96/156)
- **Irregular / Protected Words**: 66.67% (2/3)
- **Ambiguous / Uninflected Roots**: 88.10% (37/42)

### 3. Sentence Tokenization Slices
- **Standard Sentence Boundaries (`።`, `?`, `!`, `፧`, `፨`)**: Exact Match: 100.00% | F1 Score: 100.00%
- **Word Separators (`፡` vs `፡፡`)**: Exact Match: 100.00% | F1 Score: 100.00%
- **Abbreviations (e.g. `ዓ.ም.`, `ት/ቤት`, `ወ/ሮ`)**: Exact Match: 66.67% | F1 Score: 66.67%

## Performance Throughput & Latency (JS vs WASM vs Python PyO3)

### Short Sentences (~15 characters)
*Payload: "ሐኪም ኀይሉ ሄደ።"*
- **JS Throughput**: 540531 ops/sec | p50: 1.41 μs | p95: 2.28 μs | p99: 3.18 μs
- **WASM Throughput**: 412702 ops/sec | p50: 1.89 μs | p95: 3.31 μs | p99: 5.32 μs
- **Python (Rust PyO3) Throughput**: 713428 ops/sec | Avg Latency: 1.40 μs

### Medium Paragraphs (~200 characters)
- **JS Throughput**: 62777 ops/sec | p50: 15.42 μs | p95: 16.66 μs | p99: 22.92 μs
- **WASM Throughput**: 90321 ops/sec | p50: 10.76 μs | p95: 11.22 μs | p99: 16.15 μs
- **Python (Rust PyO3) Throughput**: 139320 ops/sec | Avg Latency: 7.18 μs

### Large Documents (~2000 characters)
- **JS Throughput**: 6358 ops/sec | p50: 152.48 μs | p95: 169.77 μs | p99: 259.35 μs
- **WASM Throughput**: 9377 ops/sec | p50: 105.17 μs | p95: 111.63 μs | p99: 129.84 μs
- **Python (Rust PyO3) Throughput**: 16060 ops/sec | Avg Latency: 62.27 μs

## Benchmark Scripts
- Accuracy evaluation: [benchmark/accuracy.js](./benchmark/accuracy.js)
- Search recall evaluation: [benchmark/search_recall.js](./benchmark/search_recall.js)
- Speed (JS / WASM): [benchmark/speed.js](./benchmark/speed.js)
- Speed (Python PyO3): [benchmark/python_speed.py](./benchmark/python_speed.py)
- Runner & CI gate: [benchmark/run-all.js](./benchmark/run-all.js)
