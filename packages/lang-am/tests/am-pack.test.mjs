import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validatePack } from "../../validate-pack/dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const amJsonPath = path.resolve(__dirname, "../am.json");
const amPack = JSON.parse(fs.readFileSync(amJsonPath, "utf8"));

test("am.json passes strict schema and semantic validation with zero errors and zero warnings", () => {
  const result = validatePack(amPack);
  assert.equal(result.isValid, true);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

test("am.json includes complete Ethiopic numbers including 10000 (፼)", () => {
  assert.equal(amPack.numbers?.ethiopic_to_arabic?.["፼"], "10000");
  assert.equal(Object.keys(amPack.numbers?.ethiopic_to_arabic ?? {}).length, 20);
});

test("am.json has protected_words and lexicon with zero stopword overlap", () => {
  const protectedWords = amPack.stemmer?.protected_words ?? [];
  const lexicon = amPack.stemmer?.lexicon ?? [];
  assert.ok(protectedWords.length >= 3);
  assert.ok(lexicon.length >= 20);

  const stopwordSet = new Set(amPack.stopwords ?? []);
  const overlaps = [...protectedWords, ...lexicon].filter((w) => stopwordSet.has(w));
  assert.deepEqual(overlaps, []);
});

test("am.json meta version matches package.json version", () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../package.json"), "utf8"));
  assert.equal(amPack.meta?.version, pkg.version);
});
