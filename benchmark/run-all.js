import { execSync } from "child_process";
import fs from "fs";
import os from "os";
import pathModule from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = pathModule.dirname(__filename);

const benchmarkDir = __dirname;
const rootDir = pathModule.resolve(benchmarkDir, "..");

function resolvePythonBin() {
  const venvPy = pathModule.join(rootDir, "packages/py-fidel-tools/.venv/bin/python");
  return fs.existsSync(venvPy) ? venvPy : "python3";
}

function getRustVersion() {
  try {
    return execSync("rustc --version", { encoding: "utf8" }).trim();
  } catch {
    return "rustc (not in PATH)";
  }
}

console.log("==================================================");
console.log("RUNNING FULL FIDEL TOOLS BENCHMARK SUITE");
console.log("==================================================");

try {
  // 1. Run accuracy checks (strictly on held-out benchmark/data/test/)
  console.log("\nStep 1: Running Accuracy Evaluations (held-out test/)...");
  execSync(`node ${pathModule.join(benchmarkDir, "accuracy.js")}`, { stdio: "inherit" });

  // 1.5 Run search recall benchmark
  console.log("\nStep 1.5: Running Search Recall Benchmark...");
  execSync(`node ${pathModule.join(benchmarkDir, "search_recall.js")}`, { stdio: "inherit" });

  // 2. Run speed checks
  console.log("\nStep 2: Running Speed Benchmarks...");
  execSync(`node ${pathModule.join(benchmarkDir, "speed.js")}`, { stdio: "inherit" });

  // 2.5 Run Python speed checks
  console.log("\nStep 2.5: Running Python Speed Benchmarks...");
  const pythonBin = resolvePythonBin();
  execSync(`${pythonBin} ${pathModule.join(benchmarkDir, "python_speed.py")}`, {
    stdio: "inherit",
  });

  // 3. Read results
  const accuracy = JSON.parse(
    fs.readFileSync(pathModule.join(benchmarkDir, "accuracy_results.json"), "utf8"),
  );
  const searchRecall = JSON.parse(
    fs.readFileSync(pathModule.join(benchmarkDir, "search_recall_results.json"), "utf8"),
  );
  const speed = JSON.parse(
    fs.readFileSync(pathModule.join(benchmarkDir, "speed_results.json"), "utf8"),
  );
  const pythonSpeed = JSON.parse(
    fs.readFileSync(pathModule.join(benchmarkDir, "python_speed_results.json"), "utf8"),
  );

  // 4. Enforce accuracy regression gates
  console.log("\nStep 3: Checking Accuracy Regressions...");

  const normThresh = 90.0;
  if (accuracy.normalization.jsAcc < normThresh || accuracy.normalization.wasmAcc < normThresh) {
    throw new Error(
      `Normalization accuracy regression! JS: ${accuracy.normalization.jsAcc.toFixed(2)}%, WASM: ${accuracy.normalization.wasmAcc.toFixed(2)}% (threshold: ${normThresh}%)`,
    );
  }

  const stemThresh = 62.0;
  if (accuracy.stemming.acc < stemThresh || accuracy.stemming.wasmAcc < stemThresh) {
    throw new Error(
      `Stemming accuracy regression! JS: ${accuracy.stemming.acc.toFixed(2)}%, WASM: ${accuracy.stemming.wasmAcc.toFixed(2)}% (threshold: ${stemThresh}%)`,
    );
  }

  const tokenThresh = 85.0;
  if (accuracy.tokenization.f1 < tokenThresh || accuracy.tokenization.wasmF1 < tokenThresh) {
    throw new Error(
      `Tokenization F1 regression! JS: ${accuracy.tokenization.f1.toFixed(2)}%, WASM: ${accuracy.tokenization.wasmF1.toFixed(2)}% (threshold: ${tokenThresh}%)`,
    );
  }

  const stopThresh = 95.0;
  if (accuracy.stopwords.acc < stopThresh) {
    throw new Error(
      `Stopwords precision regression! ${accuracy.stopwords.acc.toFixed(2)}% (threshold: ${stopThresh}%)`,
    );
  }

  const translitThresh = 80.0;
  if (accuracy.transliteration.acc < translitThresh) {
    throw new Error(
      `Transliteration round-trip regression! ${accuracy.transliteration.acc.toFixed(2)}% (threshold: ${translitThresh}%)`,
    );
  }

  const wordTokThresh = 90.0;
  if (accuracy.wordTokenization.f1 < wordTokThresh) {
    throw new Error(
      `Word tokenization F1 regression! ${accuracy.wordTokenization.f1.toFixed(2)}% (threshold: ${wordTokThresh}%)`,
    );
  }

  const recallThresh = 80.0;
  if (searchRecall.fidelRecall < recallThresh) {
    throw new Error(
      `Search recall regression! ${searchRecall.fidelRecall.toFixed(2)}% (threshold: ${recallThresh}%)`,
    );
  }

  console.log("✓ All accuracy metrics met regression baselines.");

  // 5. Generate BENCHMARKS.md
  console.log("\nStep 4: Regenerating BENCHMARKS.md...");

  const systemInfo = {
    os: `${os.type()} ${os.release()} (${os.arch()})`,
    cpu: os.cpus()[0]?.model ?? "unknown",
    cores: os.cpus().length,
    node: process.version,
    python: pythonSpeed.metadata?.pythonVersion ?? "python3",
    rust: getRustVersion(),
  };

  const getTokF1 = (cat) => {
    const stats = accuracy.tokenization.categories[cat];
    if (!stats) return "N/A";
    const prec = stats.correctTokens / (stats.generatedTokens || 1);
    const rec = stats.correctTokens / (stats.expectedTokens || 1);
    const f1 = prec + rec > 0 ? ((2 * prec * rec) / (prec + rec)) * 100 : 0;
    return `${f1.toFixed(2)}%`;
  };

  const getTokExact = (cat) => {
    const stats = accuracy.tokenization.categories[cat];
    if (!stats) return "N/A";
    return `${((stats.exactMatches / stats.total) * 100).toFixed(2)}%`;
  };

  const normOverallAcc = accuracy.normalization.jsAcc;
  const tokF1 = accuracy.tokenization.f1;
  const stemAcc = accuracy.stemming.acc;
  const stopAcc = accuracy.stopwords.acc;
  const translitAcc = accuracy.transliteration.acc;
  const wordTokF1 = accuracy.wordTokenization.f1;
  const sentimentF1 = accuracy.sentiment.macroF1;

  const mdContent = `# Fidel Tools Performance & Accuracy Benchmarks

This page documents the held-out accuracy, search recall, and throughput/latency benchmarks of the Fidel Tools Amharic preprocessing engine.

*Regenerated dynamically by [benchmark/run-all.js](./benchmark/run-all.js).*

## System Environment & Methodology
- **OS**: ${systemInfo.os}
- **Processor**: ${systemInfo.cpu} (${systemInfo.cores} cores)
- **Node.js**: ${systemInfo.node}
- **Python**: ${systemInfo.python} (PyO3 native Rust extension: ${pythonSpeed.metadata?.nativeEnabled ? "enabled" : "disabled"})
- **Rust**: ${systemInfo.rust}
- **Evaluation split**: Held-out \`benchmark/data/test/\` (${accuracy.metadata.goldStemsCount} real inflected words in \`gold_stems.json\`, ${accuracy.metadata.goldStemsVerified} owner-verified so far; 40% dev / 60% test)
- **Speed warm-up**: ${speed.metadata?.warmupIterations ?? 500} iterations per payload size
- **Speed run counts**: Short = ${speed.short.iterations}, Medium = ${speed.medium.iterations}, Large = ${speed.large.iterations}

## Headline Accuracy (Overall Held-Out Test Set)

| Component | Metric | Overall Score | Baseline (No-Op) | Test Size |
| --- | --- | :---: | :---: | :---: |
| **Normalizer** | Exact Match | **${normOverallAcc.toFixed(2)}%** | ${accuracy.baselines.normalizationNoOpAcc.toFixed(2)}% | ${accuracy.normalization.total} sentences |
| **Sentence Tokenizer** | Boundary F1 | **${tokF1.toFixed(2)}%** | — | ${accuracy.tokenization.total} passages |
| **Light Stemmer** | Root Match | **${stemAcc.toFixed(2)}%** | ${accuracy.baselines.stemmingIdentityAcc.toFixed(2)}% | ${accuracy.stemming.total} real inflected words |
| **Stopword Remover** | Token Precision | **${stopAcc.toFixed(2)}%** | — | ${accuracy.stopwords.total} checks |
| **Transliterator (Felig)** | Injective Round-Trip | **${translitAcc.toFixed(2)}%** | — | ${accuracy.transliteration.total} words |
| **Word Tokenizer** | Token F1 | **${wordTokF1.toFixed(2)}%** | — | ${accuracy.wordTokenization.total} sentences |
| **Sentiment *(Experimental)*** | Macro F1 | **${sentimentF1.toFixed(2)}%** | — | ${accuracy.sentiment.total} sentences |

## Search Recall Benchmark
Evaluated on ${searchRecall.documentCount} Amharic documents and ${searchRecall.queryCount} queries containing Ethiopic homophone variants (\`ሐ/ሃ\`, \`ኀ/ሃ\`, \`ፀ/ጸ\`, \`ሠ/ሰ\`, \`ዓ/አ\`) and inflected forms.

| Pipeline | Macro Recall | Gain |
| --- | :---: | :---: |
| **Without Fidel Tools** (exact raw token match) | ${searchRecall.baselineRecall.toFixed(2)}% | — |
| **With Fidel Tools** (normalize + stopword + stem) | **${searchRecall.fidelRecall.toFixed(2)}%** | **+${searchRecall.absoluteGain.toFixed(2)}%** |

## Slice Breakdowns

### 1. Normalization Slices
- **Homophones Mapping**: ${((accuracy.normalization.categories.homophones.jsMatches / accuracy.normalization.categories.homophones.total) * 100).toFixed(2)}% (${accuracy.normalization.categories.homophones.jsMatches}/${accuracy.normalization.categories.homophones.total})
- **Labialization Preservation (opt-in off by default)**: ${((accuracy.normalization.categories.labialization.jsMatches / accuracy.normalization.categories.labialization.total) * 100).toFixed(2)}% (${accuracy.normalization.categories.labialization.jsMatches}/${accuracy.normalization.categories.labialization.total})
- **Gemination Collapse (3+ → 1)**: ${((accuracy.normalization.categories.gemination.jsMatches / accuracy.normalization.categories.gemination.total) * 100).toFixed(2)}% (${accuracy.normalization.categories.gemination.jsMatches}/${accuracy.normalization.categories.gemination.total})
- **Clean Text**: ${((accuracy.normalization.categories.clean.jsMatches / accuracy.normalization.categories.clean.total) * 100).toFixed(2)}% (${accuracy.normalization.categories.clean.jsMatches}/${accuracy.normalization.categories.clean.total})

### 2. Stemming Slices
- **Regular Affixes (Nouns & Verbs)**: ${((accuracy.stemming.categories.regular.matches / accuracy.stemming.categories.regular.total) * 100).toFixed(2)}% (${accuracy.stemming.categories.regular.matches}/${accuracy.stemming.categories.regular.total})
- **Irregular / Protected Words**: ${((accuracy.stemming.categories.irregular.matches / accuracy.stemming.categories.irregular.total) * 100).toFixed(2)}% (${accuracy.stemming.categories.irregular.matches}/${accuracy.stemming.categories.irregular.total})
- **Ambiguous / Uninflected Roots**: ${((accuracy.stemming.categories.ambiguous.matches / accuracy.stemming.categories.ambiguous.total) * 100).toFixed(2)}% (${accuracy.stemming.categories.ambiguous.matches}/${accuracy.stemming.categories.ambiguous.total})

### 3. Sentence Tokenization Slices
- **Standard Sentence Boundaries (\`።\`, \`?\`, \`!\`, \`፧\`, \`፨\`)**: Exact Match: ${getTokExact("standard")} | F1 Score: ${getTokF1("standard")}
- **Word Separators (\`፡\` vs \`፡፡\`)**: Exact Match: ${getTokExact("word_separator")} | F1 Score: ${getTokF1("word_separator")}
- **Abbreviations (e.g. \`ዓ.ም.\`, \`ት/ቤት\`, \`ወ/ሮ\`)**: Exact Match: ${getTokExact("abbreviation")} | F1 Score: ${getTokF1("abbreviation")}

## Performance Throughput & Latency (JS vs WASM vs Python PyO3)

### Short Sentences (~15 characters)
*Payload: "${shortPayloadText()}"*
- **JS Throughput**: ${speed.short.js.throughput.toFixed(0)} ops/sec | p50: ${speed.short.js.p50.toFixed(2)} μs | p95: ${speed.short.js.p95.toFixed(2)} μs | p99: ${speed.short.js.p99.toFixed(2)} μs
- **WASM Throughput**: ${speed.short.wasm.throughput.toFixed(0)} ops/sec | p50: ${speed.short.wasm.p50.toFixed(2)} μs | p95: ${speed.short.wasm.p95.toFixed(2)} μs | p99: ${speed.short.wasm.p99.toFixed(2)} μs
- **Python (Rust PyO3) Throughput**: ${pythonSpeed.short.throughput.toFixed(0)} ops/sec | Avg Latency: ${pythonSpeed.short.avg.toFixed(2)} μs

### Medium Paragraphs (~200 characters)
- **JS Throughput**: ${speed.medium.js.throughput.toFixed(0)} ops/sec | p50: ${speed.medium.js.p50.toFixed(2)} μs | p95: ${speed.medium.js.p95.toFixed(2)} μs | p99: ${speed.medium.js.p99.toFixed(2)} μs
- **WASM Throughput**: ${speed.medium.wasm.throughput.toFixed(0)} ops/sec | p50: ${speed.medium.wasm.p50.toFixed(2)} μs | p95: ${speed.medium.wasm.p95.toFixed(2)} μs | p99: ${speed.medium.wasm.p99.toFixed(2)} μs
- **Python (Rust PyO3) Throughput**: ${pythonSpeed.medium.throughput.toFixed(0)} ops/sec | Avg Latency: ${pythonSpeed.medium.avg.toFixed(2)} μs

### Large Documents (~2000 characters)
- **JS Throughput**: ${speed.large.js.throughput.toFixed(0)} ops/sec | p50: ${speed.large.js.p50.toFixed(2)} μs | p95: ${speed.large.js.p95.toFixed(2)} μs | p99: ${speed.large.js.p99.toFixed(2)} μs
- **WASM Throughput**: ${speed.large.wasm.throughput.toFixed(0)} ops/sec | p50: ${speed.large.wasm.p50.toFixed(2)} μs | p95: ${speed.large.wasm.p95.toFixed(2)} μs | p99: ${speed.large.wasm.p99.toFixed(2)} μs
- **Python (Rust PyO3) Throughput**: ${pythonSpeed.large.throughput.toFixed(0)} ops/sec | Avg Latency: ${pythonSpeed.large.avg.toFixed(2)} μs

## Benchmark Scripts
- Accuracy evaluation: [benchmark/accuracy.js](./benchmark/accuracy.js)
- Search recall evaluation: [benchmark/search_recall.js](./benchmark/search_recall.js)
- Speed (JS / WASM): [benchmark/speed.js](./benchmark/speed.js)
- Speed (Python PyO3): [benchmark/python_speed.py](./benchmark/python_speed.py)
- Runner & CI gate: [benchmark/run-all.js](./benchmark/run-all.js)
`;

  const mdPath = pathModule.join(rootDir, "BENCHMARKS.md");
  fs.writeFileSync(mdPath, mdContent);
  console.log(`✓ Successfully regenerated ${mdPath}`);
} catch (error) {
  console.error("\n❌ Benchmark run failed!");
  console.error(error.stack || error.message);
  process.exit(1);
}

function shortPayloadText() {
  return "ሐኪም ኀይሉ ሄደ።";
}
