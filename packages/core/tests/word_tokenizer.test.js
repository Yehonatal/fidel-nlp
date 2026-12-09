import fs from "fs";
import { resolve } from "path";
import { Pipeline } from "../dist/pipeline.js";
import { wordTokenize } from "../dist/word_tokenizer.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

describe("Amharic Word Tokenizer", () => {
  const pipeline = new Pipeline(amPack);

  test("splits on spaces, hulet neteb, and punctuation", () => {
    const input = "ሰላም፡ ዓለም፣ እንዴት ነህ?";
    const expected = ["ሰላም", "ዓለም", "እንዴት", "ነህ"];
    expect(wordTokenize(input, amPack)).toEqual(expected);
    expect(pipeline.wordTokenize(input)).toEqual(expected);
  });

  test("preserves known abbreviations, initialisms, and decimals", () => {
    const input = "በ2016 ዓ.ም. ት/ቤት እና ወ/ሮ አበበች 3.14 ነጥብ አመጡ።";
    expect(wordTokenize(input, amPack)).toEqual([
      "በ2016",
      "ዓ.ም.",
      "ት/ቤት",
      "እና",
      "ወ/ሮ",
      "አበበች",
      "3.14",
      "ነጥብ",
      "አመጡ",
    ]);
  });

  test("handles empty string", () => {
    expect(wordTokenize("", amPack)).toEqual([]);
    expect(pipeline.wordTokenize("")).toEqual([]);
  });

  test("Phase 4: handles « », ፧, ፨, ፡፡ and never drops non-delimiter text", () => {
    expect(wordTokenize("«ሰላም»፣ እንዴት ነህ፧ አንድ፨ ሁለት፡፡", amPack)).toEqual([
      "ሰላም",
      "እንዴት",
      "ነህ",
      "አንድ",
      "ሁለት",
    ]);

    const sample = "በ2016 ዓ.ም. «ት/ቤት» እና ወ/ሮ አበበች 3.14 ነጥብ አመጡ፧";
    const tokens = wordTokenize(sample, amPack);
    const joined = tokens.join("");
    for (const ch of sample) {
      if (/[\u1200-\u135F0-9A-Za-z]/.test(ch)) {
        expect(joined).toContain(ch);
      }
    }
  });
});
