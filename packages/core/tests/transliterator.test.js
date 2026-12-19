import fs from "fs";
import { resolve } from "path";
import transliterate from "../dist/transliterator.js";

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
];
const en_testWords = [
  "wenber",
  "wenberE",
  "wenberh",
  "wenberx",
  "wenberu",
  "wenberWa",
  "wenberacn",
  "wenberachu",
  "wenberacew",
  "wenberoc",
  "wenberocE",
  "wenberoch",
  "wenberocx",
  "wenberocu",
  "wenberocWa",
  "wenberocacn",
  "wenberocachu",
  "wenberocacew",
  "lj",
  "yelj",
  "ljoc",
  "ljocacn",
  "ljocacew",
  "ljocacewn",
  "bEtoc",
  "wl",
  "gorebEtocacn",
  "felege",
  "felegecw",
  "felalege",
  "sedadebe",
  "qedadede",
  "xefafene",
  "qTel",
  "qTeloc",
  "qTelaqTel",
  "weTaweT",
  "slemayleweT",
  "tebela",
  "tefelalege",
  "temekakere",
  "tbiteNanet",
  "tefokakere",
  "temesasele",
  "testekakele",
  "tenkebakebe",
  "mestekakel",
  "menkebakeb",
  "Tebib",
  "Tebab",
  "tmhrt",
  "beityoPya",
  "yeityoPya",
];

const en_expected_output = [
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
  "ተስተካከለ",
  "ተንከባከበ",
  "መስተካከል",
  "መንከባከብ",
  "ጠቢብ",
  "ጠባብ",
  "ትምህርት",
  "በኢትዮጵያ",
  "የኢትዮጵያ",
];

test("Amharic to ASCII transliterator", () => {
  for (let index = 0; index < amh_testWords_input.length; index++) {
    const amh_input = amh_testWords_input[index];
    const amh_output = en_expected_output[index];
    const english = en_testWords[index];

    expect(transliterate.felig_transliterate(amh_input, "am", amPack)).toBe(english);

    expect(transliterate.felig_transliterate(english, "en", amPack)).toBe(amh_output);
  }
});

test("Preserves whitespace and punctuation during transliteration", () => {
  const amh_input = "ወንበር ልጅ ቤቶች።";
  const expected_en = "wenber lj bEtoc።";
  expect(transliterate.felig_transliterate(amh_input, "am", amPack)).toBe(expected_en);

  const en_input = "wenber lj bEtoc።";
  const expected_amh = "ወንበር ልጅ ቤቶች።";
  expect(transliterate.felig_transliterate(en_input, "en", amPack)).toBe(expected_amh);
});

test("Phase 1: felig round-trip on ሃ, ዓ, ዕ and unmapped passthrough/strip/error", () => {
  expect(transliterate.felig_transliterate("ሃኪም", "am", amPack)).toBe("hakim");
  expect(transliterate.felig_transliterate("hakim", "en", amPack)).toBe("ሃኪም");
  expect(transliterate.felig_transliterate("ሃገር", "am", amPack)).toBe("hager");
  expect(transliterate.felig_transliterate("ዓለም", "am", amPack)).toBe("alem");
  expect(transliterate.felig_transliterate("alem", "en", amPack)).toBe("አለም");
  expect(transliterate.felig_transliterate("ዕድሜ", "am", amPack)).toBe("IdmE");
  expect(transliterate.felig_transliterate("IdmE", "en", amPack)).toBe("እድሜ");
  expect(transliterate.felig_transliterate("ዓመት", "am", amPack)).toBe("amet");

  const mixed = "ሰላም hello-world «2016» ፳፫";
  expect(transliterate.felig_transliterate(mixed, "am", amPack)).toBe(
    "selam hello-world «2016» ፳፫",
  );
  expect(transliterate.felig_transliterate(mixed, "am", amPack, { onUnmapped: "strip" })).toBe(
    "selam  2016 ",
  );
  expect(() =>
    transliterate.felig_transliterate("ሰላም!", "am", amPack, { onUnmapped: "error" }),
  ).not.toThrow();
  expect(() =>
    transliterate.felig_transliterate("hello", "am", amPack, { onUnmapped: "error" }),
  ).toThrow();
});

test("Phase 1: exhaustive SERA round-trip across all Ethiopic families and orders", () => {
  const seraMap = amPack.transliteration.sera.map;
  const nonInjectiveKnown = new Set([
    // Homophones & variants that collapse in SERA reverse lookup
    "ሃ",
    "ሐ",
    "ሑ",
    "ሒ",
    "ሓ",
    "ሔ",
    "ሕ",
    "ሖ",
    "ሗ",
    "ኀ",
    "ኁ",
    "ኂ",
    "ኃ",
    "ኄ",
    "ኅ",
    "ኆ",
    "ኋ",
    "ሠ",
    "ሡ",
    "ሢ",
    "ሣ",
    "ሤ",
    "ሥ",
    "ሦ",
    "ሧ",
    "ኣ",
    "ዐ",
    "ዑ",
    "ዒ",
    "ዓ",
    "ዔ",
    "ዕ",
    "ዖ",
    "ፀ",
    "ፁ",
    "ፂ",
    "ፃ",
    "ፄ",
    "ፅ",
    "ፆ",
  ]);
  for (const [ethiopic] of Object.entries(seraMap)) {
    if (nonInjectiveKnown.has(ethiopic)) continue;
    const latin = transliterate.sera_transliterate(ethiopic, "am", amPack);
    const back = transliterate.sera_transliterate(latin, "en", amPack);
    expect(back).toBe(ethiopic);
  }
});
