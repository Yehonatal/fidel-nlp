import fs from "fs";
import { resolve } from "path";
import { lexAnalyze } from "../dist/lexical_analyzer.js";
import { normalize } from "../dist/normalizer.js";
import { Pipeline } from "../dist/pipeline.js";
import { sentenceTokenize } from "../dist/sentence_tokenizer.js";
import { stem } from "../dist/stemmer.js";
import { removeStopwords } from "../dist/stopword_remover.js";
import { felig_transliterate, sera_transliterate } from "../dist/transliterator.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

describe("Amharic Pipeline Normalizer, Tokenizers & Native Parity", () => {
  const pipeline = new Pipeline(amPack);

  test("reports WASM native engine as active", () => {
    expect(pipeline.isNativeEnabled).toBe(true);
  });

  test("normalizes characters using char_map", () => {
    const input = "ሐኪም ኀይሉ";
    const expected = "ሀኪም ሀይሉ";
    expect(normalize(input, amPack)).toBe(expected);
    expect(pipeline.normalize(input)).toBe(expected);
  });

  test("preserves labialized characters by default and expands when opted in", () => {
    const input = "በልቷል ሟች";
    expect(normalize(input, amPack)).toBe("በልቷል ሟች");
    expect(pipeline.normalize(input)).toBe("በልቷል ሟች");
    expect(normalize(input, amPack, { expandLabialized: true })).toBe("በልቱዋል ሙዋች");
    expect(pipeline.normalize(input, { expandLabialized: true })).toBe("በልቱዋል ሙዋች");
  });

  test("collapses gemination runs of 3+ down to 1", () => {
    const input = "እባክህህህህ በጣምምምምም አበበ";
    const expected = "እባክህ በጣም አበበ";
    expect(normalize(input, amPack)).toBe(expected);
    expect(pipeline.normalize(input)).toBe(expected);
  });

  test("normalizes batches consistently with single-string normalize", () => {
    const batch = ["ሐኪም ኀይሉ", "በልቷል", "", "እባክህህህህ"];
    expect(pipeline.normalizeBatch(batch)).toEqual(batch.map((t) => normalize(t, amPack)));
    expect(pipeline.normalizeBatch([])).toEqual([]);
  });

  test("tokenizes sentences based on sentence boundaries", () => {
    const input = "ይህ የመጀመሪያው ዓረፍተ ነገር ነው። ሁለተኛው ደግሞ ይከተላል፡ ሦስተኛውም አለ!";
    const expected = ["ይህ የመጀመሪያው ዓረፍተ ነገር ነው", "ሁለተኛው ደግሞ ይከተላል፡ ሦስተኛውም አለ"];
    expect(sentenceTokenize(input, amPack)).toEqual(expected);
    expect(pipeline.sentenceTokenize(input)).toEqual(expected);
  });

  test("maintains full JS vs WASM parity across all accelerated stages", () => {
    const sample = "ሐኪም ኀይሉ በ2016 ዓ.ም. ት/ቤት እና በአፍሪካችን ሄዱ። 3.14 ነጥብ!";
    expect(pipeline.sentenceTokenize(sample)).toEqual(sentenceTokenize(sample, amPack));
    expect(pipeline.lexAnalyze(sample)).toBe(lexAnalyze(sample, amPack));

    for (const word of ["ወንበር", "ልጆቻቸውን", "በአፍሪካችን", "ኢትዮጵያቸው", "ፈላለገ", "ሐኪም"]) {
      expect(pipeline.stem(word)).toBe(stem(word, amPack));
      const latin = pipeline.feligTransliterate(word, "am");
      expect(latin).toBe(felig_transliterate(word, "am", amPack));
      expect(pipeline.feligTransliterate(latin, "en")).toBe(
        felig_transliterate(latin, "en", amPack),
      );
      const sera = pipeline.seraTransliterate(word, "am");
      expect(sera).toBe(sera_transliterate(word, "am", amPack));
    }
  });

  test("runs configurable end-to-end process()", () => {
    const res = pipeline.process("ሐኪም ኀይሉ እና ፳፫ ልጆቻቸውን", {
      normalize: true,
      convertNumbers: true,
      removeStopwords: true,
      stem: true,
    });
    expect(res.normalized).toBe("ሀኪም ሀይሉ እና 23 ልጆቻቸውን");
    expect(res.tokens).toEqual(["ሀኪም", "ሀይሉ", "እና", "23", "ልጆቻቸውን"]);
    expect(res.filteredTokens).not.toContain("እና");
    expect(res.stems).toContain("ልጅ");

    expect(pipeline.process("")).toEqual({
      original: "",
      normalized: "",
      tokens: [],
      filteredTokens: [],
      stems: [],
    });
  });

  test("supports configurable stopword_affixes on custom packs without leaving orphaned affixes", () => {
    const customPack = {
      ...amPack,
      stopwords: ["ቤት"],
      stopword_affixes: { prefixes: ["መ"], suffixes: ["ች"] },
    };
    expect(removeStopwords("መቤትች አዲስ", customPack).trim()).toBe("አዲስ");
  });

  test("supports pack-driven unicode_ranges and disabling Amharic stemmer rewrites", () => {
    // Extended Ethiopic (Gurage/Tigrigna) range 2D80-2DDF + empty affixes/rewrites
    const customPack = {
      ...amPack,
      meta: { ...amPack.meta, unicode_ranges: ["1200-137F", "2D80-2DDF"] },
      stopwords: ["ⶀ"],
      stopword_affixes: { prefixes: [], suffixes: [] },
      stemmer: {
        ...amPack.stemmer,
        suffixes: ["ዎች"],
        suffix_rewrites: {},
        extra_cv_suffixes: [],
      },
    };
    expect(removeStopwords("ⶀ ሰላም", customPack)).toBe(" ሰላም");
    const customPipeline = new Pipeline(customPack);
    expect(customPipeline.sentenceTokenize("ⶀ.ⶁ. ሰላም።")).toEqual(["ⶀ.ⶁ. ሰላም"]);
    // With suffix_rewrites: {}, "ኦች" is NOT auto-generated from "ዎች"
    expect(customPipeline.stem("ልጆች")).toBe("ልጆች");
    expect(stem("ልጆች", customPack)).toBe("ልጆች");
  });
});
