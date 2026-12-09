import fs from "fs";
import { resolve } from "path";
import { Pipeline } from "../dist/pipeline.js";
import { sentenceTokenize } from "../dist/sentence_tokenizer.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

describe("Amharic Sentence Tokenizer", () => {
  const pipeline = new Pipeline(amPack);

  test("splits on standard Ethiopic and ASCII sentence boundaries", () => {
    const input = "አዲስ አበባ ትልቅ ከተማ ናት። ዶክተር አበበ ዛሬ ይመጣል? በጣም ጥሩ!";
    const expected = ["አዲስ አበባ ትልቅ ከተማ ናት", "ዶክተር አበበ ዛሬ ይመጣል", "በጣም ጥሩ"];
    expect(sentenceTokenize(input, amPack)).toEqual(expected);
    expect(pipeline.sentenceTokenize(input)).toEqual(expected);
  });

  test("does not split on hulet neteb word separator", () => {
    const input = "ልጁ፡በልቷል፡ቤተሰብም፡አለ። አዲስ፡አበባ፡ቆንጆ፡ናት!";
    expect(sentenceTokenize(input, amPack)).toEqual(["ልጁ፡በልቷል፡ቤተሰብም፡አለ", "አዲስ፡አበባ፡ቆንጆ፡ናት"]);
  });

  test("preserves decimal numbers and dotted abbreviations", () => {
    const input = "በ 2015 ዓ.ም ዋጋው 3.14 ነበር። አ.አ. ትልቅ ከተማ ናት።";
    expect(sentenceTokenize(input, amPack)).toEqual(["በ 2015 ዓ.ም ዋጋው 3.14 ነበር", "አ.አ. ትልቅ ከተማ ናት"]);
  });

  test("handles empty input", () => {
    expect(sentenceTokenize("", amPack)).toEqual([]);
    expect(pipeline.sentenceTokenize("")).toEqual([]);
  });

  test("Phase 4: splits on ፧, ፨, and ፡፡ while preserving single ፡", () => {
    expect(sentenceTokenize("ምን ሆነ፧ ሄደ።", amPack)).toEqual(["ምን ሆነ", "ሄደ"]);
    expect(sentenceTokenize("አንድ፨ ሁለት።", amPack)).toEqual(["አንድ", "ሁለት"]);
    expect(sentenceTokenize("ሰላም፡፡ እንዴት ነህ?", amPack)).toEqual(["ሰላም", "እንዴት ነህ"]);
    expect(sentenceTokenize("ልጁ፡በልቷል፡ቤተሰብም፡አለ።", amPack)).toEqual([
      "ልጁ፡በልቷል፡ቤተሰብም፡አለ",
    ]);
    expect(pipeline.sentenceTokenize("ሰላም፡፡ እንዴት ነህ፧")).toEqual(["ሰላም", "እንዴት ነህ"]);
  });
});
