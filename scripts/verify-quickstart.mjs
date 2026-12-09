import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pipeline } from "../packages/core/dist/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const amPack = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../packages/lang-am/am.json"), "utf8"),
);

const nlp = new Pipeline(amPack);

// /install TypeScript & WASM quickstarts
assert.equal(nlp.normalize("ሐኪም ኀይሉ ሰላምምምም"), "ሀኪም ሀይሉ ሰላም");
assert.equal(nlp.stem("ልጆቻቸውን"), "ልጅ");
assert.equal(nlp.normalize("ኣዲስ ኣበባ"), "አዲስ አበባ");
assert.equal(nlp.convertNumbers("፩፼፼"), "100000000");

// README quickstart assertions
assert.equal(nlp.normalize("ሐኪም ኀይሉ በልቷልልል!"), "ሀኪም ሀይሉ በልቷል!");
assert.equal(nlp.removeStopwords("ያወጣውን የተጨማሪ እሴት"), "ያወጣውን የተጨማሪ እሴት");
assert.equal(nlp.stem("ከተማችን"), "ከተማ");

console.log("✓ TypeScript / WASM quickstart snippets verified.");
