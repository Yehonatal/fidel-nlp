import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { fixPack, validatePack } from "../dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const binPath = path.resolve(__dirname, "../dist/bin.js");

function makeMinimalValidPack() {
  return {
    meta: { code: "am", name: "Amharic", script: "ethiopic", version: "0.3.0" },
    normalization: {
      char_map: { ሐ: "ሃ" },
      labialized_map: { ቷ: "ቱዋ" },
      gemination_threshold: 2,
    },
    tokenization: {
      split_on_spaces: true,
      sentence_boundaries: ["።", "."],
      punctuation: ["፣"],
      exceptions: { "ት/ቤት": ["ትምህርት", "ቤት"] },
    },
    stopwords: ["እና"],
    stemmer: {
      prefixes: ["የ"],
      suffixes: ["ኦች"],
      protected_words: ["ኢትዮጵያ"],
    },
    transliteration: {
      sera: { scheme: "sera", map: { ሀ: "ha", ሃ: "ha" } },
      felig: { scheme: "felig", map: { ሃ: "ha" } },
    },
    numbers: {
      ethiopic_to_arabic: { "፩": "1", "፼": "10000" },
    },
  };
}

test("validates a complete minimal pack with no errors or warnings", () => {
  const res = validatePack(makeMinimalValidPack());
  assert.equal(res.isValid, true);
  assert.deepEqual(res.errors, []);
  assert.deepEqual(res.warnings, []);
});

test("rejects missing required blocks and empty strings", () => {
  const broken = { meta: { code: "am", name: "Amharic", script: "ethiopic" } };
  const res = validatePack(broken);
  assert.equal(res.isValid, false);
  assert.ok(res.errors.some((e) => e.includes("stemmer")));
  assert.ok(res.errors.some((e) => e.includes("stopwords")));
  assert.ok(res.errors.some((e) => e.includes("transliteration")));

  const withEmpty = makeMinimalValidPack();
  withEmpty.stopwords.push("");
  withEmpty.normalization.char_map[""] = "ሀ";
  const res2 = validatePack(withEmpty);
  assert.equal(res2.isValid, false);
  assert.ok(res2.errors.some((e) => e.includes("stopwords[1]")));
  assert.ok(res2.errors.some((e) => e.includes("empty key")));
});

test("detects cycles, self-mappings, and multi-hop chains", () => {
  const pack = makeMinimalValidPack();
  pack.normalization.char_map = {
    a: "b",
    b: "a",
    c: "c",
    d: "e",
    e: "f",
  };
  const res = validatePack(pack);
  assert.equal(res.isValid, false);
  assert.ok(res.errors.some((e) => e.includes("Cyclic mapping")));
  assert.ok(res.warnings.some((w) => w.includes("self-mapping")));
  assert.ok(res.warnings.some((w) => w.includes("Multi-hop chain")));
});

test("reports transliteration collisions and un-normalized words in pedantic mode", () => {
  const pack = makeMinimalValidPack();
  pack.transliteration.felig.map = { አ: "a", ኣ: "a" };
  pack.stopwords.push("ሐኪም");

  const normalRes = validatePack(pack);
  assert.equal(normalRes.warnings.length, 0);
  assert.ok(normalRes.info.length >= 2);

  const pedanticRes = validatePack(pack, { pedantic: true });
  assert.ok(pedanticRes.warnings.some((w) => w.includes("Transliteration collision")));
  assert.ok(pedanticRes.warnings.some((w) => w.includes("un-normalized homophone")));
});

test("fixPack is immutable and resolves self-mappings, chains, empty strings, and overlaps", () => {
  const pack = makeMinimalValidPack();
  pack.normalization.char_map = { c: "c", d: "e", e: "f" };
  pack.stopwords = ["እና", "እና", "", "ኢትዮጵያ"];
  pack.stemmer.prefixes = ["የ", "የ", ""];

  const snapshot = JSON.stringify(pack);
  const { fixedPack, fixedCount } = fixPack(pack);

  assert.equal(JSON.stringify(pack), snapshot);
  assert.ok(fixedCount >= 5);
  assert.equal(fixedPack.normalization.char_map.c, undefined);
  assert.equal(fixedPack.normalization.char_map.d, "f");
  assert.deepEqual(fixedPack.stopwords, ["እና"]);
  assert.deepEqual(fixedPack.stemmer.prefixes, ["የ"]);
});

test("CLI supports --json, --strict, and --fix", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "validate-pack-test-"));
  const filePath = path.join(tmpDir, "pack.json");
  const pack = makeMinimalValidPack();
  pack.stopwords = ["እና", "እና"];
  fs.writeFileSync(filePath, JSON.stringify(pack, null, 2));

  const strictFail = spawnSync("node", [binPath, "--strict", "--json", filePath], {
    encoding: "utf8",
  });
  assert.equal(strictFail.status, 1);
  const parsedFail = JSON.parse(strictFail.stdout);
  assert.equal(parsedFail.isValid, false);
  assert.ok(parsedFail.warnings.length > 0);

  const fixPass = spawnSync("node", [binPath, "--fix", "--strict", "--json", filePath], {
    encoding: "utf8",
  });
  assert.equal(fixPass.status, 0);
  const parsedPass = JSON.parse(fixPass.stdout);
  assert.equal(parsedPass.isValid, true);
  assert.equal(parsedPass.fixedCount, 1);

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("validates meta.unicode_ranges, stemmer.suffix_rewrites, and stemmer.extra_cv_suffixes", () => {
  const pack = makeMinimalValidPack();
  pack.meta.unicode_ranges = ["1200-137F", "2D80-2DDF"];
  pack.stemmer.suffix_rewrites = { ዎ: "ኦ" };
  pack.stemmer.extra_cv_suffixes = ["Wa"];
  assert.equal(validatePack(pack).isValid, true);

  pack.meta.unicode_ranges = ["137F-1200"];
  const bad = validatePack(pack);
  assert.equal(bad.isValid, false);
  assert.ok(bad.errors.some((e) => e.includes("unicode_ranges")));
});

test("validates sentiment lexicon fields and neutral_threshold bounds", () => {
  const pack = makeMinimalValidPack();
  pack.sentiment = {
    model: "am-sentiment-v1",
    lexicon: "am-sentiment-lexicon-v1",
    positive_words: { ጥሩ: 1.0 },
    negative_words: { መጥፎ: 1.0 },
    negators: ["አይደለም"],
    negation_prefixes: ["አል"],
    intensifiers: { በጣም: 1.5 },
    neutral_threshold: 0.15,
  };
  assert.equal(validatePack(pack).isValid, true);

  pack.sentiment.neutral_threshold = 2;
  pack.sentiment.positive_words = { ጥሩ: "bad" };
  const bad = validatePack(pack);
  assert.equal(bad.isValid, false);
  assert.ok(bad.errors.some((e) => e.includes("neutral_threshold")));
  assert.ok(bad.errors.some((e) => e.includes("positive_words")));
});

test("Phase 4: rejects suspicious tokenization.exceptions entries", () => {
  const pack = makeMinimalValidPack();
  pack.tokenization.exceptions = {
    "ት/ቤት": ["ትምህርት", "ቤት"],
    "ዓም": ["ዓመተ", "ምህረት"],
    "ግርማ/ልምጭ": ["ኃይለ", "ልምጭ"],
  };
  const res = validatePack(pack);
  assert.equal(res.isValid, false);
  assert.ok(res.errors.some((e) => e.includes("ዓም")));
  assert.ok(res.errors.some((e) => e.includes("ግርማ/ልምጭ")));
});
