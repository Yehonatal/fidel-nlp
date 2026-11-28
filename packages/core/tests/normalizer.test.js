import fs from "fs";
import { resolve } from "path";
import { normalize } from "../dist/normalizer.js";
import { Pipeline } from "../dist/pipeline.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

describe("Amharic Normalizer", () => {
  const pipeline = new Pipeline(amPack);

  test("normalizes all fidel orders of homophone families", () => {
    const input = "ሐሑሒሓሔሕሖ ኀኁኂኃኄኅኆ ሠሡሢሣሤሥሦ ዐዑዒዓዔዕዖ";
    const expected = "ሃሁሂሃሄህሆ ሃሁሂሃሄህሆ ሰሱሲሳሴስሶ አኡኢአኤእኦ";
    expect(normalize(input, amPack)).toBe(expected);
    expect(pipeline.normalize(input)).toBe(expected);
  });

  test("expands labialized characters including homophone labializations", () => {
    expect(normalize("በልቷል ሟች ሗላ ሧ", amPack)).toBe("በልቱዋል ሙዋች ሁዋላ ሱዋ");
    expect(pipeline.normalize("በልቷል ሟች ሗላ ሧ")).toBe("በልቱዋል ሙዋች ሁዋላ ሱዋ");
  });

  test("collapses gemination down to configured threshold", () => {
    expect(normalize("ሰላምምምም", amPack)).toBe("ሰላምም");
    expect(pipeline.normalize("ሰላምምምም")).toBe("ሰላምም");
  });

  test("handles empty input and missing normalization config", () => {
    expect(normalize("", amPack)).toBe("");
    expect(pipeline.normalize("")).toBe("");
    expect(normalize("ሰላም", { ...amPack, normalization: undefined })).toBe("ሰላም");
  });
});
