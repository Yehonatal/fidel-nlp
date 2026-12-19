import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeSentiment,
  convertNumbers,
  ethiopicToArabicNumber,
  felig_transliterate,
  lexAnalyze,
  normalize,
  removeStopwords,
  sentenceTokenize,
  sera_transliterate,
  stem,
  wordTokenize,
} from "../packages/core/dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const amPack = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../packages/lang-am/am.json"), "utf8"),
);

const args = process.argv.slice(2);
const suiteIdx = args.indexOf("--suite");
const targetSuite = suiteIdx !== -1 ? args[suiteIdx + 1] : null;
const allowFail = args.includes("--report-only");

const SUITES = [
  "normalize",
  "transliterate",
  "stem",
  "lex_analyze",
  "stopwords",
  "tokenize",
  "numbers",
  "sentiment",
];

function runCase(c) {
  switch (c.fn) {
    case "normalize":
      assert.equal(normalize(c.input, amPack, c.options), c.expected);
      break;
    case "transliterate_roundtrip": {
      const fn = c.scheme === "sera" ? sera_transliterate : felig_transliterate;
      const lat = fn(c.input, "am", amPack);
      const back = fn(lat, "en", amPack);
      assert.equal(lat, c.expected_latin);
      assert.equal(back, c.expected_roundtrip);
      break;
    }
    case "transliterate_to_latin": {
      const fn = c.scheme === "sera" ? sera_transliterate : felig_transliterate;
      assert.equal(fn(c.input, "am", amPack), c.expected);
      break;
    }
    case "transliterate_from_latin": {
      const fn = c.scheme === "sera" ? sera_transliterate : felig_transliterate;
      assert.equal(fn(c.input, "en", amPack), c.expected);
      break;
    }
    case "stem":
      assert.equal(stem(c.input, amPack), c.expected);
      break;
    case "lex_analyze":
      assert.equal(lexAnalyze(c.input, amPack).trim(), c.expected);
      break;
    case "remove_stopwords_tokens": {
      const out = removeStopwords(c.input, amPack);
      const tokens = wordTokenize(out, amPack);
      for (const keep of c.must_keep) {
        assert.ok(tokens.includes(keep), `Expected token '${keep}' in ${JSON.stringify(tokens)}`);
      }
      for (const drop of c.must_drop) {
        assert.ok(!tokens.includes(drop), `Did not expect '${drop}' in ${JSON.stringify(tokens)}`);
      }
      break;
    }
    case "word_tokenize":
      assert.deepEqual(wordTokenize(c.input, amPack), c.expected);
      break;
    case "sentence_tokenize":
      assert.deepEqual(sentenceTokenize(c.input, amPack), c.expected);
      break;
    case "ethiopic_to_arabic":
      assert.equal(ethiopicToArabicNumber(c.input, amPack), c.expected);
      break;
    case "convert_numbers":
      assert.equal(convertNumbers(c.input, amPack), c.expected);
      break;
    case "analyze_sentiment":
      assert.equal(analyzeSentiment(c.input, amPack).label, c.expected_label);
      break;
    default:
      throw new Error(`Unknown conformance fn: ${c.fn}`);
  }
}

let totalPassed = 0;
let totalFailed = 0;

for (const suite of SUITES) {
  if (targetSuite && suite !== targetSuite) continue;
  const cases = JSON.parse(fs.readFileSync(path.join(__dirname, `${suite}.json`), "utf8"));
  let passed = 0;
  let failed = 0;
  for (const c of cases) {
    try {
      runCase(c);
      passed++;
    } catch (err) {
      failed++;
      console.log(`  [FAIL][TS][${suite}] ${c.input} — ${c.note || ""}`);
      console.log(`    ${err.message}`);
    }
  }
  totalPassed += passed;
  totalFailed += failed;
  console.log(`[TS] ${suite}: ${passed}/${cases.length} passed (${failed} failed)`);
}

console.log(`\n[TS] TOTAL: ${totalPassed} passed, ${totalFailed} failed`);
if (totalFailed > 0 && !allowFail) {
  process.exit(1);
}
