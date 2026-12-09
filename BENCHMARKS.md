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
- **JS Throughput**: 438495 ops/sec | p50: 1.25 μs | p95: 1.82 μs | p99: 5.75 μs
- **WASM Throughput**: 474948 ops/sec | p50: 1.39 μs | p95: 2.22 μs | p99: 3.26 μs
- **Python (Rust PyO3) Throughput**: 1778591 ops/sec | Avg Latency: 0.56 μs

### Medium Paragraphs (~200 characters)
- **JS Throughput**: 59153 ops/sec | p50: 16.30 μs | p95: 17.31 μs | p99: 21.52 μs
- **WASM Throughput**: 125135 ops/sec | p50: 7.81 μs | p95: 8.13 μs | p99: 10.33 μs
- **Python (Rust PyO3) Throughput**: 169932 ops/sec | Avg Latency: 5.88 μs

### Large Documents (~2000 characters)
- **JS Throughput**: 5853 ops/sec | p50: 166.94 μs | p95: 180.96 μs | p99: 316.72 μs
- **WASM Throughput**: 13444 ops/sec | p50: 73.66 μs | p95: 77.27 μs | p99: 79.76 μs
- **Python (Rust PyO3) Throughput**: 16447 ops/sec | Avg Latency: 60.80 μs

## Benchmark Scripts
- Accuracy evaluation: [benchmark/accuracy.js](./benchmark/accuracy.js)
- Search recall evaluation: [benchmark/search_recall.js](./benchmark/search_recall.js)
- Speed (JS / WASM): [benchmark/speed.js](./benchmark/speed.js)
- Speed (Python PyO3): [benchmark/python_speed.py](./benchmark/python_speed.py)
- Runner & CI gate: [benchmark/run-all.js](./benchmark/run-all.js)
