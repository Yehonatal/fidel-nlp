# Fidel Tools Performance & Accuracy Benchmarks

This page documents the held-out accuracy, search recall, and throughput/latency benchmarks of the Fidel Tools Amharic preprocessing engine.

*Regenerated dynamically by [benchmark/run-all.js](./benchmark/run-all.js).*

## System Environment & Methodology
- **OS**: Linux 7.0.0-44-generic (x64)
- **Processor**: AMD Ryzen 7 4700U with Radeon Graphics (8 cores)
- **Node.js**: v26.13.0
- **Python**: 3.14.4 (PyO3 native Rust extension: enabled)
- **Rust**: rustc 1.100.1 (20ddd0171 2026-11-25)
- **Evaluation split**: Held-out `benchmark/data/test/` (340 real inflected words in `gold_stems.json`, 0 owner-verified so far; 40% dev / 60% test)
- **Speed warm-up**: 500 iterations per payload size
- **Speed run counts**: Short = 10000, Medium = 5000, Large = 1000

## Headline Accuracy (Overall Held-Out Test Set)

| Component | Metric | Overall Score | Baseline (No-Op) | Test Size |
| --- | --- | :---: | :---: | :---: |
| **Normalizer** | Exact Match | **96.67%** | 40.00% | 30 sentences |
| **Sentence Tokenizer** | Boundary F1 | **90.91%** | — | 12 passages |
| **Light Stemmer** | Root Match | **66.67%** | 23.38% | 201 real inflected words |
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
- **Irregular / Protected Words**: 33.33% (1/3)
- **Ambiguous / Uninflected Roots**: 88.10% (37/42)

### 3. Sentence Tokenization Slices
- **Standard Sentence Boundaries (`።`, `?`, `!`, `፧`, `፨`)**: Exact Match: 100.00% | F1 Score: 100.00%
- **Word Separators (`፡` vs `፡፡`)**: Exact Match: 100.00% | F1 Score: 100.00%
- **Abbreviations (e.g. `ዓ.ም.`, `ት/ቤት`, `ወ/ሮ`)**: Exact Match: 66.67% | F1 Score: 66.67%

## Performance Throughput & Latency (JS vs WASM vs Python PyO3)

### Short Sentences (~15 characters)
*Payload: "ሐኪም ኀይሉ ሄደ።"*
- **JS Throughput**: 379303 ops/sec | p50: 2.10 μs | p95: 2.42 μs | p99: 4.28 μs
- **WASM Throughput**: 370669 ops/sec | p50: 2.17 μs | p95: 3.02 μs | p99: 3.86 μs
- **Python (Rust PyO3) Throughput**: 1067065 ops/sec | Avg Latency: 0.94 μs

### Medium Paragraphs (~200 characters)
- **JS Throughput**: 36412 ops/sec | p50: 26.36 μs | p95: 27.93 μs | p99: 34.17 μs
- **WASM Throughput**: 79281 ops/sec | p50: 12.17 μs | p95: 12.80 μs | p99: 17.81 μs
- **Python (Rust PyO3) Throughput**: 105888 ops/sec | Avg Latency: 9.44 μs

### Large Documents (~2000 characters)
- **JS Throughput**: 3764 ops/sec | p50: 259.47 μs | p95: 282.16 μs | p99: 437.36 μs
- **WASM Throughput**: 8745 ops/sec | p50: 113.30 μs | p95: 117.67 μs | p99: 125.95 μs
- **Python (Rust PyO3) Throughput**: 10334 ops/sec | Avg Latency: 96.77 μs

## Benchmark Scripts
- Accuracy evaluation: [benchmark/accuracy.js](./benchmark/accuracy.js)
- Search recall evaluation: [benchmark/search_recall.js](./benchmark/search_recall.js)
- Speed (JS / WASM): [benchmark/speed.js](./benchmark/speed.js)
- Speed (Python PyO3): [benchmark/python_speed.py](./benchmark/python_speed.py)
- Runner & CI gate: [benchmark/run-all.js](./benchmark/run-all.js)
