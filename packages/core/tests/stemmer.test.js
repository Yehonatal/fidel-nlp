import fs from "fs";
import { resolve } from "path";
import { stem } from "../dist/stemmer.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

const amh_testWords_input = [
  "ወንበር",
  "ወንበሬ",
  "ወንበርህ",
  "ወንበርሽ",
  "ወንበሩ",
  "ወንበሯ",
  "ወንበራችን",
  "ወንበራችሁ",
  "ወንበራቸው",
  "ወንበሮች",
  "ወንበሮቼ",
  "ወንበሮችህ",
  "ወንበሮችሽ",
  "ወንበሮቹ",
  "ወንበሮቿ",
  "ወንበሮቻችን",
  "ወንበሮቻችሁ",
  "ወንበሮቻቸው",
  "ልጅ",
  "የልጅ",
  "ልጆች",
  "ልጆቻችን",
  "ልጆቻቸው",
  "ልጆቻቸውን",
  "ቤቶች",
  "ውል",
  "ጎረቤቶቻችን",
  "ፈለገ",
  "ፈለገችው",
  "ፈላለገ",
  "ሰዳደበ",
  "ቀዳደደ",
  "ሸፋፈነ",
  "ቅጠል",
  "ቅጠሎች",
  "ቅጠላቅጠል",
  "ወጣወጥ",
  "ስለማይለወጥ",
  "ተበላ",
  "ተፈላለገ",
  "ተመካከረ",
  "ትቢተኛነት",
  "ተፎካከረ",
  "ተመሳሰለ",
  "ተስተካከለ", //special case, what has T as prefix?
  "ተንከባከበ", //special case
  "መስተካከል", //special case
  "መንከባከብ",
  "ጠቢብ",
  "ጠባብ",
  "ትምህርት",
  "በኢትዮጵያ",
  "የኢትዮጵያ",
  "ዳቦዎች",
  "ዳቦ",
];
const amh_testWords_output = [
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ወንበር",
  "ልጅ",
  "ልጅ",
  "ልጅ",
  "ልጅ",
  "ልጅ",
  "ልጅ",
  "ቤት",
  "ውል",
  "ጎረቤት",
  "ፈለገ",
  "ፈለገ",
  "ፈለገ",
  "ሰደበ",
  "ቀደደ",
  "ሸፈነ",
  "ቅጠል",
  "ቅጠል",
  "ቅጠል",
  "ወጥ",
  "ለወጥ",
  "በላ",
  "ፈለገ",
  "መከረ",
  "ትቢተ",
  "ፎከረ",
  "መሰለ",
  "ስተከለ",
  "ንከባከበ",
  "ካከል",
  "መንከባከብ",
  "ጠቢብ",
  "ጠባብ",
  "ትምህርት",
  "ኢትዮጵያ",
  "ኢትዮጵያ",
  "ዳቦ",
  "ዳቦ",
];

test("Takes Amharic language words and produces a stem", () => {
  for (let index = 0; index < amh_testWords_input.length; index++) {
    const amh_input = amh_testWords_input[index];
    const amh_output = amh_testWords_output[index];

    expect(stem(amh_input, amPack)).toBe(amh_output);
  }
});

test("Handles -a vowel elision on protected words and empty input", () => {
  expect(stem("", amPack)).toBe("");
  expect(stem("በአፍሪካችን", amPack)).toBe("አፍሪካ");
  expect(stem("ከኢትዮጵያችን", amPack)).toBe("ኢትዮጵያ");
  expect(stem("ኢትዮጵያቸው", amPack)).toBe("ኢትዮጵያ");
  expect(stem("ስለኢትዮጵያቸው", amPack)).toBe("ኢትዮጵያ");
});

test("Phase 3: guards single-char affixes, restores vowel elision, supports multi-affix and modes", () => {
  // No over-stripping on common words
  expect(stem("አዲስ", amPack)).toBe("አዲስ");
  expect(stem("አበባ", amPack)).toBe("አበባ");
  expect(stem("ከተማ", amPack)).toBe("ከተማ");
  expect(stem("መኪና", amPack)).toBe("መኪና");
  expect(stem("ጊዜ", amPack)).toBe("ጊዜ");
  expect(stem("ዓለም", amPack)).toBe("አለም");
  expect(stem("ሐኪም", amPack)).toBe("ሀኪም");
  expect(stem("በጣም", amPack)).toBe("በጣም");
  expect(stem("እንጀራ", amPack)).toBe("እንጀራ");

  // Vowel elision on non-protected lexicon roots
  expect(stem("ከተማችን", amPack)).toBe("ከተማ");
  expect(stem("ስራችን", amPack)).toBe("ስራ");

  // Multi-affix verbs
  expect(stem("ትሄዳለች", amPack)).toBe("ሄድ");
  expect(stem("ተናግረዋል", amPack)).toBe("ናግር");
  expect(stem("በላሁ", amPack)).toBe("በላ");

  // Aggressive mode strips more aggressively than light mode
  expect(stem("ጊዜ", amPack, { mode: "light" })).toBe("ጊዜ");
  expect(stem("ጊዜ", amPack, { mode: "aggressive" })).toBe("ጊዝ");
});
