import fs from "fs";
import { resolve } from "path";
import { normalize } from "../dist/normalizer.js";
import { Pipeline } from "../dist/pipeline.js";
import rmvStopwrd from "../dist/stopword_remover.js";
import { wordTokenize } from "../dist/word_tokenizer.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

describe("Stopword Remover", () => {
  const pipeline = new Pipeline(amPack);

  test("removes function stopwords without leaving orphaned affixes", () => {
    const out = rmvStopwrd("ይህ ሞባይል እና ኮምፒዩተር ከእነዚህ ጋር", amPack);
    const tokens = wordTokenize(out, amPack);
    expect(tokens).toEqual(["ሞባይል", "ኮምፒዩተር"]);
  });

  test("preserves content words, entities, and sentiment words", () => {
    const content = "ሀገር ህዝብ ልጅ ሰው ስራ መንግስት ከተማ ዜና ችግር ጥሩ መልካም ተማሪዎች ዶክተር ሴት ወንድ ብር ቢቢሲ የኢትዮጵያ";
    expect(wordTokenize(rmvStopwrd(content, amPack), amPack)).toEqual(
      wordTokenize(content, amPack),
    );
    expect(wordTokenize(rmvStopwrd("የተጨማሪ እሴት ለተማሪዎች የመንግስት", amPack), amPack)).toEqual([
      "የተጨማሪ",
      "እሴት",
      "ለተማሪዎች",
      "የመንግስት",
    ]);
  });

  test("agrees between removeStopwords and pipeline.process across homophone variants", () => {
    for (const text of [
      "ስለዚህ ጉዳይ በዚህ ቀን",
      "ሥለዚህ ጉዳይ በዚህ ቀን",
      "እነዚህ ልጆች ወደ ቤት ሄዱ",
      "ዕነዚህ ልጆች ወደ ቤት ሄዱ",
    ]) {
      const norm = normalize(text, amPack);
      const viaFn = wordTokenize(rmvStopwrd(norm, amPack), amPack);
      const viaRawFn = wordTokenize(normalize(rmvStopwrd(text, amPack), amPack), amPack);
      const viaPipeline = pipeline.process(text).filteredTokens;
      expect(viaFn).toEqual(viaPipeline);
      expect(viaRawFn).toEqual(viaPipeline);
    }
  });
});
