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

// Helper to read JSONL
function readJsonl(filePath) {
  const fileContent = fs.readFileSync(filePath, "utf8");
  return fileContent
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
}

function evaluateNormalization() {
  console.log("Evaluating Normalization Accuracy...");
  const corpusPath = path.resolve(__dirname, "corpus/normalization.jsonl");
  const dataset = readJsonl(corpusPath);

  let jsMatches = 0;
  let wasmMatches = 0;
  const total = dataset.length;

  // Track categories
  const categories = {};

  for (const { input, expected, category } of dataset) {
    const jsResult = normalize(input, amPack);
    const wasmResult = pipeline.normalize(input);

    const jsIsMatch = jsResult === expected;
    const wasmIsMatch = wasmResult === expected;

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

  console.log(`  JS Normalizer Accuracy  : ${jsAcc.toFixed(2)}% (${jsMatches}/${total})`);
  console.log(`  WASM Normalizer Accuracy: ${wasmAcc.toFixed(2)}% (${wasmMatches}/${total})`);

  console.log("  Category Breakdown:");
  for (const [cat, stats] of Object.entries(categories)) {
    const jsCatAcc = (stats.jsMatches / stats.total) * 100;
    const wasmCatAcc = (stats.wasmMatches / stats.total) * 100;
    console.log(
      `    - ${cat}: JS: ${jsCatAcc.toFixed(2)}% (${stats.jsMatches}/${stats.total}) | WASM: ${wasmCatAcc.toFixed(2)}% (${stats.wasmMatches}/${stats.total})`,
    );
  }

  return { jsAcc, wasmAcc, categories };
}

function evaluateStemming() {
  console.log("Evaluating Stemming Accuracy...");
  const corpusPath = path.resolve(__dirname, "corpus/stemming.jsonl");
  const dataset = readJsonl(corpusPath);

  let jsMatches = 0;
  let wasmMatches = 0;
  const total = dataset.length;

  // Track categories
  const categories = {};

  for (const { input, expected, category } of dataset) {
    const jsResult = stem(input, amPack);
    const wasmResult = pipeline.stem(input);
    const isJsMatch = jsResult === expected;
    const isWasmMatch = wasmResult === expected;
    if (isJsMatch) jsMatches++;
    if (isWasmMatch) wasmMatches++;

    if (!categories[category]) {
      categories[category] = { total: 0, matches: 0, wasmMatches: 0 };
    }
    categories[category].total++;
    if (isJsMatch) categories[category].matches++;
    if (isWasmMatch) categories[category].wasmMatches++;
  }

  const acc = (jsMatches / total) * 100;
  const wasmAcc = (wasmMatches / total) * 100;
  console.log(`  JS Stemmer Accuracy     : ${acc.toFixed(2)}% (${jsMatches}/${total})`);
  console.log(`  WASM Stemmer Accuracy   : ${wasmAcc.toFixed(2)}% (${wasmMatches}/${total})`);

  console.log("  Category Breakdown:");
  for (const [cat, stats] of Object.entries(categories)) {
    const catAcc = (stats.matches / stats.total) * 100;
    console.log(`    - ${cat}: ${catAcc.toFixed(2)}% (${stats.matches}/${stats.total})`);
  }

  return { acc, wasmAcc, categories };
}

function evaluateTokenization() {
  console.log("Evaluating Tokenization Accuracy...");
  const corpusPath = path.resolve(__dirname, "corpus/tokenization.jsonl");
  const dataset = readJsonl(corpusPath);

  let exactMatches = 0;
  let wasmExactMatches = 0;
  let totalTokenPairs = 0;
  let correctTokenPairs = 0;
  let wasmCorrectTokenPairs = 0;
  let generatedTokens = 0;
  let wasmGeneratedTokens = 0;

  const total = dataset.length;

  // Track categories
  const categories = {};

  for (const { input, expected, category } of dataset) {
    const result = sentenceTokenize(input, amPack);
    const wasmResult = pipeline.sentenceTokenize(input);

    // Check exact array match
    const isExact =
      expected.length === result.length && expected.every((val, index) => val === result[index]);
    if (isExact) {
      exactMatches++;
    }
    const isWasmExact =
      expected.length === wasmResult.length &&
      expected.every((val, index) => val === wasmResult[index]);
    if (isWasmExact) {
      wasmExactMatches++;
    }

    // Boundary metrics calculation (token overlapping for Precision, Recall, F1)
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

  // NLP Precision, Recall, F1
  const precision = correctTokenPairs / (generatedTokens || 1);
  const recall = correctTokenPairs / (totalTokenPairs || 1);
  const f1 = ((2 * precision * recall) / (precision + recall || 1)) * 100;

  const wasmPrecision = wasmCorrectTokenPairs / (wasmGeneratedTokens || 1);
  const wasmRecall = wasmCorrectTokenPairs / (totalTokenPairs || 1);
  const wasmF1 = ((2 * wasmPrecision * wasmRecall) / (wasmPrecision + wasmRecall || 1)) * 100;

  console.log(`  JS Tokenizer Exact      : ${exactAcc.toFixed(2)}% (${exactMatches}/${total})`);
  console.log(`  WASM Tokenizer Exact    : ${wasmExactAcc.toFixed(2)}% (${wasmExactMatches}/${total})`);
  console.log(
    `  Tokenizer F1 Score      : ${f1.toFixed(2)}% (WASM: ${wasmF1.toFixed(2)}%, P: ${(precision * 100).toFixed(2)}%, R: ${(recall * 100).toFixed(2)}%)`,
  );

  console.log("  Category Breakdown:");
  for (const [cat, stats] of Object.entries(categories)) {
    const catExactAcc = (stats.exactMatches / stats.total) * 100;
    const catPrec = stats.correctTokens / (stats.generatedTokens || 1);
    const catRec = stats.correctTokens / (stats.expectedTokens || 1);
    const catF1 = ((2 * catPrec * catRec) / (catPrec + catRec || 1)) * 100;
    console.log(
      `    - ${cat}: Exact Match: ${catExactAcc.toFixed(2)}% | F1 Score: ${catF1.toFixed(2)}%`,
    );
  }

  return { exactAcc, wasmExactAcc, f1, wasmF1, categories };
}

function evaluateTransliteration() {
  console.log("Evaluating Transliteration Round-Trip Accuracy...");
  const corpusPath = path.resolve(__dirname, "corpus/normalization.jsonl");
  const dataset = readJsonl(corpusPath);
  // Evaluate on unique normalized expected sentences
  const sentences = Array.from(new Set(dataset.map((d) => d.expected)));

  let matches = 0;
  for (const s of sentences) {
    const normalized = pipeline.normalize(s);
    const latin = felig_transliterate(normalized, "am", amPack);
    const roundTrip = felig_transliterate(latin, "en", amPack);
    if (roundTrip === normalized) {
      matches++;
    }
  }

  const acc = (matches / (sentences.length || 1)) * 100;
  console.log(`  Transliterator Round-Trip: ${acc.toFixed(2)}% (${matches}/${sentences.length})`);
  return { acc, matches, total: sentences.length };
}

function evaluateStopwords() {
  console.log("Evaluating Stopword Removal Precision...");
  const cases = [
    { input: "ይህ ሞባይል እና ኮምፒዩተር", mustKeep: ["ሞባይል", "ኮምፒዩተር"], mustDrop: ["ይህ", "እና"] },
    { input: "ያወጣውን የተጨማሪ እሴት", mustKeep: ["ያወጣውን", "እሴት"], mustDrop: ["ተጨማሪ"] },
    { input: "ትምህርት ቤት እና መስሪያ ቤት", mustKeep: ["ትምህርት", "ቤት", "መስሪያ"], mustDrop: ["እና"] },
    { input: "እነዚህ ልጆች ወደ ቤት ሄዱ", mustKeep: ["ልጆች", "ቤት", "ሄዱ"], mustDrop: ["እነዚህ", "ወደ"] },
  ];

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
  console.log("Evaluating Word Tokenization F1...");
  const cases = [
    {
      input: "ሰላም፡ ዓለም፣ እንዴት ነህ?",
      expected: ["ሰላም", "ዓለም", "እንዴት", "ነህ"],
    },
    {
      input: "በ2016 ዓ.ም. ት/ቤት እና ወ/ሮ አበበች 3.14 ነጥብ አመጡ።",
      expected: ["በ2016", "ዓ.ም.", "ት/ቤት", "እና", "ወ/ሮ", "አበበች", "3.14", "ነጥብ", "አመጡ"],
    },
    {
      input: "አ.አ. በኢትዮጵያ ትልቅ ከተማ ናት።",
      expected: ["አ.አ.", "በኢትዮጵያ", "ትልቅ", "ከተማ", "ናት"],
    },
    {
      input: "ሐኪም፡ ኀይሉ፡ መጽሐፍ፡ ገዙ።",
      expected: ["ሐኪም", "ኀይሉ", "መጽሐፍ", "ገዙ"],
    },
    {
      input: "የገንዘብ፤ሚኒስቴር፤ም/ቤት፤አዋጅ(ቫት)፤ጸደቀ!",
      expected: ["የገንዘብ", "ሚኒስቴር", "ም/ቤት", "አዋጅ", "ቫት", "ጸደቀ"],
    },
  ];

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
  console.log("Evaluating Sentiment Macro F1...");
  const cases = [
    // Positive
    { input: "ይህ በጣም ጥሩ እና መልካም ዜና ነው።", expected: "positive" },
    { input: "ስኬታማ ልማት እና ሰላም ለሃገራችን።", expected: "positive" },
    { input: "ድንቅ ስራ ነው፣ በጣም አመሰግናለሁ!", expected: "positive" },
    { input: "ይህ ውብ እና አስደሳች ቀን ነው።", expected: "positive" },
    { input: "እጅግ ምርጥ ውጤት አመጡ።", expected: "positive" },
    { input: "ብሩህ ተስፋ እና ፍትህ ይሰፍናል።", expected: "positive" },
    { input: "ጎበዝ ተማሪ ስኬት አገኘ።", expected: "positive" },
    { input: "አሪፍ እና ጠቃሚ መጽሃፍ ነው።", expected: "positive" },
    { input: "በፍቅር እና በክብር ተቀበሉን።", expected: "positive" },
    { input: "ተደሰተ እና ድል አሸነፈ።", expected: "positive" },
    // Negative
    { input: "ይህ አሳዛኝ ችግር እና መጥፎ ውጤት ነው።", expected: "negative" },
    { input: "ይህ ጥሩ አይደለም።", expected: "negative" },
    { input: "አልወደደም እና በጣም ተበላሸ።", expected: "negative" },
    { input: "ከባድ ኪሳራ እና ውድቀት ደረሰ።", expected: "negative" },
    { input: "ሙስና እና ድህነት ትልቅ አደጋ ናቸው።", expected: "negative" },
    { input: "መልካም ዜና የለም።", expected: "negative" },
    { input: "ክፉ ስህተት እና ጉዳት አመጣ።", expected: "negative" },
    { input: "ፍርሃት እና ጭንቀት በዛ።", expected: "negative" },
    { input: "አሰልቺ እና ደካማ ዝግጅት ነው።", expected: "negative" },
    { input: "ውሸት እና አሳፋሪ ድርጊት ነው።", expected: "negative" },
    // Neutral
    { input: "ዛሬ ወደ ትምህርት ቤት ሄደ።", expected: "neutral" },
    { input: "መጽሃፉ ጠረጴዛ ላይ ተቀምጧል።", expected: "neutral" },
    { input: "በ2016 ዓ.ም. ስብሰባው ተካሄደ።", expected: "neutral" },
    { input: "አዲስ አበባ የኢትዮጵያ ዋና ከተማ ናት።", expected: "neutral" },
    { input: "ልጆቹ በጓሮ ውስጥ እየተጫወቱ ነው።", expected: "neutral" },
    { input: "ፕሮግራሙ ከሰዓት በኋላ ይጀምራል።", expected: "neutral" },
    { input: "ተማሪዎች ወደ ቤተ መጻህፍት ገቡ።", expected: "neutral" },
    { input: "ባቡሩ በሰዓቱ ደረሰ።", expected: "neutral" },
    { input: "አውቶቡሱ ወደ ባህር ዳር ሄደ።", expected: "neutral" },
    { input: "ጽሁፉ በአማርኛ ተዘጋጅቷል።", expected: "neutral" },
  ];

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

// Write results to JSON file for report consolidation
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
    },
    null,
    2,
  ),
);
