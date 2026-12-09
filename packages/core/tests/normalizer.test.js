import fs from "fs";
import { resolve } from "path";
import { normalize } from "../dist/normalizer.js";
import { Pipeline } from "../dist/pipeline.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

describe("Amharic Normalizer", () => {
  const pipeline = new Pipeline(amPack);

  test("normalizes all 7 fidel orders of homophone families to canonical forms", () => {
    const input = "ሐሑሒሓሔሕሖሗ ኀኁኂኃኄኅኆ ሠሡሢሣሤሥሦሧ ዐዑዒዓዔዕዖ ፀፁፂፃፄፅፆ ሃ ኣ";
    const expected = "ሀሁሂሀሄህሆኋ ሀሁሂሀሄህሆ ሰሱሲሳሴስሶሷ አኡኢአኤእኦ ጸጹጺጻጼጽጾ ሀ አ";
    expect(normalize(input, amPack)).toBe(expected);
    expect(pipeline.normalize(input)).toBe(expected);
  });

  test("normalizes መጽሐፍ and መፅሐፍ identically, and does not map ኸ", () => {
    expect(normalize("መጽሐፍ", amPack)).toBe("መጽሀፍ");
    expect(normalize("መፅሐፍ", amPack)).toBe("መጽሀፍ");
    expect(normalize("ኣዲስ ኣበባ", amPack)).toBe("አዲስ አበባ");
    expect(normalize("ኸረ ኹ ኺ ኻ ኼ ኽ ኾ", amPack)).toBe("ኸረ ኹ ኺ ኻ ኼ ኽ ኾ");
    expect(pipeline.normalize("ኸረ")).toBe("ኸረ");
  });

  test("preserves labialized characters by default and expands only when opted in", () => {
    expect(normalize("ቋንቋ በልቷል ሟች ጓደኛ ኳስ", amPack)).toBe("ቋንቋ በልቷል ሟች ጓደኛ ኳስ");
    expect(pipeline.normalize("ቋንቋ በልቷል ሟች")).toBe("ቋንቋ በልቷል ሟች");

    expect(normalize("በልቷል ሟች ጓደኛ ኳስ ቈየ ኰነ ጐደለ", amPack, { expandLabialized: true })).toBe(
      "በልቱዋል ሙዋች ጉዋደኛ ኩዋስ ቁወየ ኩወነ ጉወደለ",
    );
    expect(pipeline.normalize("ሗላ ሧ", { expandLabialized: true })).toBe("ሁዋላ ሱዋ");
  });

  test("collapses 3+ repeated characters down to 1 while preserving pairs", () => {
    expect(normalize("ሰላምምምም", amPack)).toBe("ሰላም");
    expect(pipeline.normalize("ሰላምምምም")).toBe("ሰላም");
    expect(normalize("አበበ", amPack)).toBe("አበበ");
    expect(pipeline.normalize("አበበ")).toBe("አበበ");
  });

  test("property: normalize is idempotent and never increases length when labialization is off", () => {
    const samples = [
      "",
      "ሐኪም ኀይሉ በልቷል ሟች",
      "ፀሃይ በምስራቅ ትወጣለች።",
      "ሰላምምምም እባክህህህህ አበበ",
      "መፅሐፍ ኣዲስ ኣበባ ኸረ ቋንቋ",
    ];
    for (const s of samples) {
      const once = normalize(s, amPack);
      const twice = normalize(once, amPack);
      expect(twice).toBe(once);
      expect(once.length).toBeLessThanOrEqual(s.length);
      expect(pipeline.process(s).normalized).toBe(pipeline.normalize(s));
      expect(pipeline.normalize(s)).toBe(once);
    }
  });

  test("handles empty input and missing normalization config", () => {
    expect(normalize("", amPack)).toBe("");
    expect(pipeline.normalize("")).toBe("");
    expect(normalize("ሰላም", { ...amPack, normalization: undefined })).toBe("ሰላም");
  });
});
