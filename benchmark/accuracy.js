import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  analyzeSentiment,
  felig_transliterate,
  normalize,
  Pipeline,
  removeStopwords,
  sentenceTokenize,
  stem,
  wordTokenize,
} from "../packages/core/dist/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const amPackPath = path.resolve(__dirname, "../packages/lang-am/am.json");
const amPack = JSON.parse(fs.readFileSync(amPackPath, "utf8"));

const pipeline = new Pipeline(amPack);

const testDir = path.resolve(__dirname, "data/test");
const devDir = path.resolve(__dirname, "data/dev");

function readJsonl(filePath) {
  const fileContent = fs.readFileSync(filePath, "utf8");
  return fileContent
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
}

function evaluateNormalization() {
  console.log("Evaluating Normalization Accuracy (held-out test/)...");
  const dataset = readJsonl(path.join(testDir, "normalization.jsonl"));

  let jsMatches = 0;
  let wasmMatches = 0;
  let baselineNoOpMatches = 0;
  const total = dataset.length;
  const categories = {};

  for (const { input, expected, category } of dataset) {
    const jsResult = normalize(input, amPack);
    const wasmResult = pipeline.normalize(input);

    const jsIsMatch = jsResult === expected;
    const wasmIsMatch = wasmResult === expected;
    if (input === expected) baselineNoOpMatches++;

    if (jsIsMatch) jsMatches++;
    if (wasmIsMatch) wasmMatches++;

    if (!categories[category]) {
      categories[category] = { total: 0, jsMatches: 0, wasmMatches: 0 };
    }
    categories[category].total++;
    if (jsIsMatch) categories[category].jsMatches++;
    if (wasmIsMatch) categories[category].wasmMatches++;
  }

  const jsAcc = (jsMatches / total) * 100;
  const wasmAcc = (wasmMatches / total) * 100;
  const noOpBaselineAcc = (baselineNoOpMatches / total) * 100;

  console.log(`  JS Normalizer Accuracy  : ${jsAcc.toFixed(2)}% (${jsMatches}/${total})`);
  console.log(`  WASM Normalizer Accuracy: ${wasmAcc.toFixed(2)}% (${wasmMatches}/${total})`);
  console.log(
    `  No-Op Baseline Accuracy : ${noOpBaselineAcc.toFixed(2)}% (${baselineNoOpMatches}/${total})`,
  );

  console.log("  Category Breakdown:");
  for (const [cat, stats] of Object.entries(categories)) {
    const jsCatAcc = (stats.jsMatches / stats.total) * 100;
    const wasmCatAcc = (stats.wasmMatches / stats.total) * 100;
    console.log(
      `    - ${cat}: JS: ${jsCatAcc.toFixed(2)}% (${stats.jsMatches}/${stats.total}) | WASM: ${wasmCatAcc.toFixed(2)}% (${stats.wasmMatches}/${stats.total})`,
    );
  }

  return { jsAcc, wasmAcc, noOpBaselineAcc, total, categories };
}

function evaluateStemming() {
  console.log("Evaluating Stemming Accuracy (held-out test/ from gold_stems.json)...");
  const dataset = readJsonl(path.join(testDir, "stemming.jsonl"));

  let jsMatches = 0;
  let wasmMatches = 0;
  let identityBaselineMatches = 0;
  const total = dataset.length;
  const categories = {};
  const posBreakdown = {};

  for (const { input, expected, category, pos } of dataset) {
    const jsResult = stem(input, amPack);
    const wasmResult = pipeline.stem(input);
    const isJsMatch = jsResult === expected;
    const isWasmMatch = wasmResult === expected;
    if (input === expected) identityBaselineMatches++;

    if (isJsMatch) jsMatches++;
    if (isWasmMatch) wasmMatches++;

    if (!categories[category]) {
      categories[category] = { total: 0, matches: 0, wasmMatches: 0 };
    }
    categories[category].total++;
    if (isJsMatch) categories[category].matches++;
    if (isWasmMatch) categories[category].wasmMatches++;

    if (pos) {
      if (!posBreakdown[pos]) {
        posBreakdown[pos] = { total: 0, matches: 0, wasmMatches: 0 };
      }
      posBreakdown[pos].total++;
      if (isJsMatch) posBreakdown[pos].matches++;
      if (isWasmMatch) posBreakdown[pos].wasmMatches++;
    }
  }

  const acc = (jsMatches / total) * 100;
  const wasmAcc = (wasmMatches / total) * 100;
  const identityBaselineAcc = (identityBaselineMatches / total) * 100;

  console.log(`  JS Stemmer Accuracy     : ${acc.toFixed(2)}% (${jsMatches}/${total})`);
  console.log(`  WASM Stemmer Accuracy   : ${wasmAcc.toFixed(2)}% (${wasmMatches}/${total})`);
  console.log(
    `  Identity Baseline Acc   : ${identityBaselineAcc.toFixed(2)}% (${identityBaselineMatches}/${total})`,
  );

  console.log("  Category Breakdown:");
  for (const [cat, stats] of Object.entries(categories)) {
    const catAcc = (stats.matches / stats.total) * 100;
    console.log(`    - ${cat}: ${catAcc.toFixed(2)}% (${stats.matches}/${stats.total})`);
  }

  return { acc, wasmAcc, identityBaselineAcc, total, categories, posBreakdown };
}

function evaluateTokenization() {
  console.log("Evaluating Sentence Tokenization Accuracy (held-out test/)...");
  const dataset = readJsonl(path.join(testDir, "tokenization.jsonl"));

  let exactMatches = 0;
  let wasmExactMatches = 0;
  let totalTokenPairs = 0;
  let correctTokenPairs = 0;
  let wasmCorrectTokenPairs = 0;
  let generatedTokens = 0;
  let wasmGeneratedTokens = 0;

  const total = dataset.length;
  const categories = {};

  for (const { input, expected, category } of dataset) {
    const result = sentenceTokenize(input, amPack);
    const wasmResult = pipeline.sentenceTokenize(input);

    const isExact =
      expected.length === result.length && expected.every((val, index) => val === result[index]);
    if (isExact) exactMatches++;

    const isWasmExact =
      expected.length === wasmResult.length &&
      expected.every((val, index) => val === wasmResult[index]);
    if (isWasmExact) wasmExactMatches++;

    const expectedSet = new Set(expected);
    totalTokenPairs += expected.length;
    generatedTokens += result.length;
    wasmGeneratedTokens += wasmResult.length;

    let currentCorrect = 0;
    for (const resToken of result) {
      if (expectedSet.has(resToken)) {
        correctTokenPairs++;
        currentCorrect++;
      }
    }
    for (const resToken of wasmResult) {
      if (expectedSet.has(resToken)) {
        wasmCorrectTokenPairs++;
      }
    }

    if (!categories[category]) {
      categories[category] = {
        total: 0,
        exactMatches: 0,
        generatedTokens: 0,
        expectedTokens: 0,
        correctTokens: 0,
      };
    }
    categories[category].total++;
    if (isExact) categories[category].exactMatches++;
    categories[category].generatedTokens += result.length;
    categories[category].expectedTokens += expected.length;
    categories[category].correctTokens += currentCorrect;
  }

  const exactAcc = (exactMatches / total) * 100;
  const wasmExactAcc = (wasmExactMatches / total) * 100;

  const precision = correctTokenPairs / (generatedTokens || 1);
  const recall = correctTokenPairs / (totalTokenPairs || 1);
  const f1 = ((2 * precision * recall) / (precision + recall || 1)) * 100;

  const wasmPrecision = wasmCorrectTokenPairs / (wasmGeneratedTokens || 1);
  const wasmRecall = wasmCorrectTokenPairs / (totalTokenPairs || 1);
  const wasmF1 = ((2 * wasmPrecision * wasmRecall) / (wasmPrecision + wasmRecall || 1)) * 100;

  console.log(`  JS Tokenizer Exact      : ${exactAcc.toFixed(2)}% (${exactMatches}/${total})`);
  console.log(
    `  WASM Tokenizer Exact    : ${wasmExactAcc.toFixed(2)}% (${wasmExactMatches}/${total})`,
  );
  console.log(
    `  Tokenizer F1 Score      : ${f1.toFixed(2)}% (WASM: ${wasmF1.toFixed(2)}%, P: ${(precision * 100).toFixed(2)}%, R: ${(recall * 100).toFixed(2)}%)`,
  );

  return { exactAcc, wasmExactAcc, f1, wasmF1, total, categories };
}

function evaluateTransliteration() {
  console.log("Evaluating Transliteration Round-Trip Accuracy (held-out test/)...");
  const dataset = readJsonl(path.join(testDir, "transliteration.jsonl"));

  let matches = 0;
  for (const row of dataset) {
    const latin = felig_transliterate(row.input, "am", amPack);
    const roundTrip = felig_transliterate(latin, "en", amPack);
    if (latin === row.expectedLatin && roundTrip === row.input) {
      matches++;
    }
  }

  const acc = (matches / (dataset.length || 1)) * 100;
  console.log(`  Transliterator Round-Trip: ${acc.toFixed(2)}% (${matches}/${dataset.length})`);
  return { acc, matches, total: dataset.length };
}

function evaluateStopwords() {
  console.log("Evaluating Stopword Removal Precision (held-out test/)...");
  const cases = readJsonl(path.join(testDir, "stopwords.jsonl"));

  let checks = 0;
  let passed = 0;
  for (const c of cases) {
    const out = removeStopwords(c.input, amPack);
    const tokens = out.split(/\s+/).filter(Boolean);
    for (const w of c.mustKeep) {
      checks++;
      if (tokens.includes(w)) passed++;
    }
    for (const w of c.mustDrop) {
      checks++;
      if (!tokens.includes(w)) passed++;
    }
  }

  const acc = (passed / (checks || 1)) * 100;
  console.log(`  Stopword Removal Precision: ${acc.toFixed(2)}% (${passed}/${checks})`);
  return { acc, passed, total: checks };
}

function evaluateWordTokenization() {
  console.log("Evaluating Word Tokenization F1 (held-out test/)...");
  const cases = readJsonl(path.join(testDir, "word_tokenization.jsonl"));

  let exactMatches = 0;
  let totalExpected = 0;
  let totalGenerated = 0;
  let totalCorrect = 0;

  for (const c of cases) {
    const out = wordTokenize(c.input, amPack);
    if (out.length === c.expected.length && out.every((t, i) => t === c.expected[i])) {
      exactMatches++;
    }
    const expSet = new Set(c.expected);
    totalExpected += c.expected.length;
    totalGenerated += out.length;
    for (const tok of out) {
      if (expSet.has(tok)) totalCorrect++;
    }
  }

  const prec = totalCorrect / (totalGenerated || 1);
  const rec = totalCorrect / (totalExpected || 1);
  const f1 = ((2 * prec * rec) / (prec + rec || 1)) * 100;
  const exactAcc = (exactMatches / cases.length) * 100;
  console.log(`  Word Tokenizer F1       : ${f1.toFixed(2)}% (Exact: ${exactAcc.toFixed(2)}%)`);
  return { f1, exactAcc, total: cases.length };
}

function evaluateSentiment() {
  console.log("Evaluating Sentiment Macro F1 (Experimental, held-out test/)...");
  const cases = readJsonl(path.join(testDir, "sentiment.jsonl"));

  const labels = ["positive", "negative", "neutral"];
  const stats = Object.fromEntries(labels.map((l) => [l, { tp: 0, fp: 0, fn: 0 }]));
  let correct = 0;

  for (const c of cases) {
    const pred = analyzeSentiment(c.input, amPack).label;
    if (pred === c.expected) {
      correct++;
      stats[pred].tp++;
    } else {
      stats[pred].fp++;
      stats[c.expected].fn++;
    }
  }

  let f1Sum = 0;
  for (const l of labels) {
    const { tp, fp, fn } = stats[l];
    const p = tp / (tp + fp || 1);
    const r = tp / (tp + fn || 1);
    const f1 = p + r > 0 ? (2 * p * r) / (p + r) : 0;
    f1Sum += f1;
  }

  const macroF1 = (f1Sum / labels.length) * 100;
  const acc = (correct / cases.length) * 100;
  console.log(
    `  Sentiment Macro F1      : ${macroF1.toFixed(2)}% (Acc: ${acc.toFixed(2)}%, ${correct}/${cases.length})`,
  );
  return { macroF1, acc, correct, total: cases.length };
}

const normResults = evaluateNormalization();
const stemResults = evaluateStemming();
const tokenResults = evaluateTokenization();
const translitResults = evaluateTransliteration();
const stopwordResults = evaluateStopwords();
const wordTokenResults = evaluateWordTokenization();
const sentimentResults = evaluateSentiment();

const goldStems = JSON.parse(fs.readFileSync(path.join(__dirname, "data/gold_stems.json"), "utf8"));
const devCounts = Object.fromEntries(
  fs
    .readdirSync(devDir)
    .map((f) => [f.replace(".jsonl", ""), readJsonl(path.join(devDir, f)).length]),
);
const testCounts = Object.fromEntries(
  fs
    .readdirSync(testDir)
    .map((f) => [f.replace(".jsonl", ""), readJsonl(path.join(testDir, f)).length]),
);

const resultsFile = path.resolve(__dirname, "accuracy_results.json");
fs.writeFileSync(
  resultsFile,
  JSON.stringify(
    {
      normalization: normResults,
      stemming: stemResults,
      tokenization: tokenResults,
      transliteration: translitResults,
      stopwords: stopwordResults,
      wordTokenization: wordTokenResults,
      sentiment: sentimentResults,
      baselines: {
        normalizationNoOpAcc: normResults.noOpBaselineAcc,
        stemmingIdentityAcc: stemResults.identityBaselineAcc,
      },
      metadata: {
        split: "test",
        goldStemsCount: goldStems.length,
        goldStemsVerified: goldStems.filter((g) => g.verified).length,
        devCounts,
        testCounts,
        generatedAt: new Date().toISOString(),
      },
    },
    null,
    2,
  ) + "\n",
);
