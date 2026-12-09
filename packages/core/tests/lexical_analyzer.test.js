import fs from "fs";
import { resolve } from "path";
import lexAnalyze from "../dist/lexical_analyzer.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

const smpl_corpus_input =
  "የገንዘብ፤ሚኒስቴር፤ም/ቤት፤ከሃያ፤ዓመታት፤በፊት፤ያወጣውን፤የተጨማሪ፤እሴት፤ታክስ(ቫት)፤አዋጅን፤የሚተካ፤ረቂቅ፤ተዘጋጀ። ረቂቅ  አዋጁ! መንግሥት ? ከቫት ታክስ የሚሰበስብበትን 'መሠረት ፩ የሚያሰፋ ስለሚሆን' ለውይይት ቀርቧል። ትምህት-ብት አና መስሪያ-ብት?";
const smpl_corpus_output =
  "የገንዘብ ሚኒስቴር ምክር ቤት ከሃያ ዓመታት በፊት ያወጣውን የተጨማሪ እሴት ታክስ ቫት አዋጅን የሚተካ ረቂቅ ተዘጋጀ ረቂቅ አዋጁ መንግሥት ከቫት ታክስ የሚሰበስብበትን መሠረት የሚያሰፋ ስለሚሆን ለውይይት ቀርቧል ትምህት ብት አና መስሪያ ብት ";

test("Separates words, expands abbreviations, removes numbers, breaks up hyphenated words, and removes punctuation from Amharic corpus", () => {
  expect(lexAnalyze(smpl_corpus_input, amPack)).toBe(smpl_corpus_output);
});

test("Expands longest abbreviations first and strips Ethiopic comma/hulet neteb/10000", () => {
  const input = "ለም/ቤቱ፣ ሰላም፡ ፼ 2026!";
  const output = lexAnalyze(input, amPack).trim();
  expect(output).toBe("ለምክር ቤቱ ሰላም");
});

test("Phase 4: uses token-boundary matching and strips guillemets, ፧, and ፨", () => {
  expect(lexAnalyze("ዓምና ዝናብ ዘነበ።", amPack).trim()).toBe("ዓምና ዝናብ ዘነበ");
  expect(lexAnalyze("የዓምደ ጽዮን ታሪክ።", amPack).trim()).toBe("የዓምደ ጽዮን ታሪክ");
  expect(lexAnalyze("«ሰላም» ምን ሆነ፧ አንድ፨", amPack).trim()).toBe("ሰላም ምን ሆነ አንድ");
});
