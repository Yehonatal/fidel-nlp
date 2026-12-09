import fs from "fs";
import { resolve } from "path";
import { convertNumbers, ethiopicToArabicNumber } from "../dist/number_converter.js";
import { Pipeline } from "../dist/pipeline.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

describe("Ethiopic Number Converter", () => {
  const pipeline = new Pipeline(amPack);

  test("parses simple and compound Ethiopic numerals", () => {
    expect(ethiopicToArabicNumber("፩", amPack)).toBe(1);
    expect(ethiopicToArabicNumber("፳፫", amPack)).toBe(23);
    expect(ethiopicToArabicNumber("፻", amPack)).toBe(100);
    expect(ethiopicToArabicNumber("፪፻", amPack)).toBe(200);
    expect(ethiopicToArabicNumber("፲፱፻፹፯", amPack)).toBe(1987);
    expect(ethiopicToArabicNumber("፪፼", amPack)).toBe(20000);
    expect(ethiopicToArabicNumber("፩፼፪፻፴፬", amPack)).toBe(10234);
    expect(ethiopicToArabicNumber("፩፼፼", amPack)).toBe(100000000);
    expect(ethiopicToArabicNumber("፪፼፼", amPack)).toBe(200000000);
    expect(ethiopicToArabicNumber("፼፼", amPack)).toBe(100000000);
    expect(ethiopicToArabicNumber("፩፼፼፫፻", amPack)).toBe(100000300);
  });

  test("returns null for non-numeral strings", () => {
    expect(ethiopicToArabicNumber("", amPack)).toBeNull();
    expect(ethiopicToArabicNumber("ሰላም", amPack)).toBeNull();
    expect(ethiopicToArabicNumber("፪a", amPack)).toBeNull();
  });

  test("converts Ethiopic numerals inside sentences", () => {
    const input = "በ፲፱፻፹፯ ዓ.ም. ፳፫ ሰዎች እና ፪፼ ብር ተገኘ።";
    const expected = "በ1987 ዓ.ም. 23 ሰዎች እና 20000 ብር ተገኘ።";
    expect(convertNumbers(input, amPack)).toBe(expected);
    expect(pipeline.convertNumbers(input)).toBe(expected);
    expect(pipeline.convertNumbers("")).toBe("");
  });
});
