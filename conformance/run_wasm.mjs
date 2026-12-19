import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pipeline } from "../packages/core/dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const amPack = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../packages/lang-am/am.json"), "utf8"),
);

const pipeline = new Pipeline(amPack);
assert.equal(pipeline.isNativeEnabled, true, "WASM native engine must be active");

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
      assert.equal(pipeline.normalize(c.input, c.options), c.expected);
      break;
    case "transliterate_roundtrip": {
      const lat =
        c.scheme === "sera"
          ? pipeline.seraTransliterate(c.input, "am")
          : pipeline.feligTransliterate(c.input, "am");
      const back =
        c.scheme === "sera"
          ? pipeline.seraTransliterate(lat, "en")
          : pipeline.feligTransliterate(lat, "en");
      assert.equal(lat, c.expected_latin);
      assert.equal(back, c.expected_roundtrip);
      break;
    }
    case "transliterate_to_latin": {
      const out =
        c.scheme === "sera"
          ? pipeline.seraTransliterate(c.input, "am")
          : pipeline.feligTransliterate(c.input, "am");
      assert.equal(out, c.expected);
      break;
    }
    case "transliterate_from_latin": {
      const out =
        c.scheme === "sera"
          ? pipeline.seraTransliterate(c.input, "en")
          : pipeline.feligTransliterate(c.input, "en");
      assert.equal(out, c.expected);
      break;
    }
    case "stem":
      assert.equal(pipeline.stem(c.input), c.expected);
      break;
    case "lex_analyze":
      assert.equal(pipeline.lexAnalyze(c.input).trim(), c.expected);
      break;
    case "remove_stopwords_tokens": {
      const out = pipeline.removeStopwords(c.input);
      const tokens = pipeline.wordTokenize(out);
      for (const keep of c.must_keep) {
        assert.ok(tokens.includes(keep), `Expected token '${keep}' in ${JSON.stringify(tokens)}`);
      }
      for (const drop of c.must_drop) {
        assert.ok(!tokens.includes(drop), `Did not expect '${drop}' in ${JSON.stringify(tokens)}`);
      }
      break;
    }
    case "word_tokenize":
      assert.deepEqual(pipeline.wordTokenize(c.input), c.expected);
      break;
    case "sentence_tokenize":
      assert.deepEqual(pipeline.sentenceTokenize(c.input), c.expected);
      break;
    case "ethiopic_to_arabic":
      assert.equal(pipeline.ethiopicToArabicNumber(c.input), c.expected);
      break;
    case "convert_numbers":
      assert.equal(pipeline.convertNumbers(c.input), c.expected);
      break;
    case "analyze_sentiment":
      assert.equal(pipeline.analyzeSentiment(c.input).label, c.expected_label);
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
      console.log(`  [FAIL][WASM][${suite}] ${c.input} — ${c.note || ""}`);
      console.log(`    ${err.message}`);
    }
  }
  totalPassed += passed;
  totalFailed += failed;
  console.log(`[WASM] ${suite}: ${passed}/${cases.length} passed (${failed} failed)`);
}

console.log(`\n[WASM] TOTAL: ${totalPassed} passed, ${totalFailed} failed`);
if (totalFailed > 0 && !allowFail) {
  process.exit(1);
}
