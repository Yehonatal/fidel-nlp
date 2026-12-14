import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const amJsonPath = path.join(rootDir, "packages/lang-am/am.json");
const pyAmJsonPath = path.join(rootDir, "packages/py-fidel-tools/fidel_tools/lang_am/am.json");

// Standard 7-order Ethiopic consonant families: [chars (7 or 8), baseLatin]
const BASE_FAMILIES = [
  { chars: ["ሀ", "ሁ", "ሂ", "ሃ", "ሄ", "ህ", "ሆ"], felig: "h", sera: "h", fourthA: true },
  { chars: ["ለ", "ሉ", "ሊ", "ላ", "ሌ", "ል", "ሎ", "ሏ"], felig: "l", sera: "l", fourthA: true },
  { chars: ["ሐ", "ሑ", "ሒ", "ሓ", "ሔ", "ሕ", "ሖ", "ሗ"], felig: "h", sera: "H", fourthA: true },
  { chars: ["መ", "ሙ", "ሚ", "ማ", "ሜ", "ም", "ሞ", "ሟ"], felig: "m", sera: "m", fourthA: true },
  { chars: ["ሠ", "ሡ", "ሢ", "ሣ", "ሤ", "ሥ", "ሦ", "ሧ"], felig: "s", sera: "s", fourthA: true },
  { chars: ["ረ", "ሩ", "ሪ", "ራ", "ሬ", "ር", "ሮ", "ሯ"], felig: "r", sera: "r", fourthA: true },
  { chars: ["ሰ", "ሱ", "ሲ", "ሳ", "ሴ", "ስ", "ሶ", "ሷ"], felig: "s", sera: "s", fourthA: true },
  { chars: ["ሸ", "ሹ", "ሺ", "ሻ", "ሼ", "ሽ", "ሾ", "ሿ"], felig: "x", sera: "x", fourthA: true },
  { chars: ["ቀ", "ቁ", "ቂ", "ቃ", "ቄ", "ቅ", "ቆ"], felig: "q", sera: "q", fourthA: true },
  { chars: ["በ", "ቡ", "ቢ", "ባ", "ቤ", "ብ", "ቦ", "ቧ"], felig: "b", sera: "b", fourthA: true },
  { chars: ["ቨ", "ቩ", "ቪ", "ቫ", "ቬ", "ቭ", "ቮ", "ቯ"], felig: "v", sera: "v", fourthA: true },
  { chars: ["ተ", "ቱ", "ቲ", "ታ", "ቴ", "ት", "ቶ", "ቷ"], felig: "t", sera: "t", fourthA: true },
  { chars: ["ቸ", "ቹ", "ቺ", "ቻ", "ቼ", "ች", "ቾ", "ቿ"], felig: "c", sera: "c", fourthA: true },
  { chars: ["ኀ", "ኁ", "ኂ", "ኃ", "ኄ", "ኅ", "ኆ"], felig: "h", sera: "h", fourthA: true },
  { chars: ["ነ", "ኑ", "ኒ", "ና", "ኔ", "ን", "ኖ", "ኗ"], felig: "n", sera: "n", fourthA: true },
  { chars: ["ኘ", "ኙ", "ኚ", "ኛ", "ኜ", "ኝ", "ኞ", "ኟ"], felig: "N", sera: "N", fourthA: true },
  { chars: ["ከ", "ኩ", "ኪ", "ካ", "ኬ", "ክ", "ኮ"], felig: "k", sera: "k", fourthA: true },
  { chars: ["ኸ", "ኹ", "ኺ", "ኻ", "ኼ", "ኽ", "ኾ"], felig: "K", sera: "K", fourthA: true },
  { chars: ["ወ", "ዉ", "ዊ", "ዋ", "ዌ", "ው", "ዎ"], felig: "w", sera: "w", fourthA: true },
  { chars: ["ዘ", "ዙ", "ዚ", "ዛ", "ዜ", "ዝ", "ዞ", "ዟ"], felig: "z", sera: "z", fourthA: true },
  { chars: ["ዠ", "ዡ", "ዢ", "ዣ", "ዤ", "ዥ", "ዦ", "ዧ"], felig: "Z", sera: "Z", fourthA: true },
  { chars: ["የ", "ዩ", "ዪ", "ያ", "ዬ", "ይ", "ዮ"], felig: "y", sera: "y", fourthA: true },
  { chars: ["ደ", "ዱ", "ዲ", "ዳ", "ዴ", "ድ", "ዶ", "ዷ"], felig: "d", sera: "d", fourthA: true },
  { chars: ["ጀ", "ጁ", "ጂ", "ጃ", "ጄ", "ጅ", "ጆ", "ጇ"], felig: "j", sera: "j", fourthA: true },
  { chars: ["ገ", "ጉ", "ጊ", "ጋ", "ጌ", "ግ", "ጎ"], felig: "g", sera: "g", fourthA: true },
  { chars: ["ጠ", "ጡ", "ጢ", "ጣ", "ጤ", "ጥ", "ጦ", "ጧ"], felig: "T", sera: "T", fourthA: true },
  { chars: ["ጨ", "ጩ", "ጪ", "ጫ", "ጬ", "ጭ", "ጮ", "ጯ"], felig: "C", sera: "C", fourthA: true },
  { chars: ["ጰ", "ጱ", "ጲ", "ጳ", "ጴ", "ጵ", "ጶ", "ጷ"], felig: "P", sera: "P", fourthA: true },
  { chars: ["ጸ", "ጹ", "ጺ", "ጻ", "ጼ", "ጽ", "ጾ", "ጿ"], felig: "SS", sera: "S", fourthA: true },
  { chars: ["ፀ", "ፁ", "ፂ", "ፃ", "ፄ", "ፅ", "ፆ"], felig: "SS", sera: "SS", fourthA: true },
  { chars: ["ፈ", "ፉ", "ፊ", "ፋ", "ፌ", "ፍ", "ፎ", "ፏ"], felig: "f", sera: "f", fourthA: true },
  { chars: ["ፐ", "ፑ", "ፒ", "ፓ", "ፔ", "ፕ", "ፖ", "ፗ"], felig: "p", sera: "p", fourthA: true },
];

const ORDER_VOWELS = ["e", "u", "i", "a", "E", "", "o", "Wa"];

// Vowel-initial families (glottal/pharyngeal)
const VOWEL_FAMILIES = [
  { chars: ["አ", "ኡ", "ኢ", "ኣ", "ኤ", "እ", "ኦ", "ኧ"], values: ["a", "u", "i", "a", "E", "I", "o", "e"] },
  { chars: ["ዐ", "ዑ", "ዒ", "ዓ", "ዔ", "ዕ", "ዖ"], values: ["a", "u", "i", "a", "E", "I", "o"] },
];

// Labialized 5-order velar/uvular/laryngeal series
const LABIALIZED_SERIES = [
  { chars: ["ቈ", "ቊ", "ቋ", "ቌ", "ቍ"], base: "q" },
  { chars: ["ኈ", "ኊ", "ኋ", "ኌ", "ኍ"], base: "h" },
  { chars: ["ኰ", "ኲ", "ኳ", "ኴ", "ኵ"], base: "k" },
  { chars: ["ዀ", "ዂ", "ዃ", "ዄ", "ዅ"], base: "K" },
  { chars: ["ጐ", "ጒ", "ጓ", "ጔ", "ጕ"], base: "g" },
];
const LABIALIZED_VOWELS = ["We", "Wi", "Wa", "WE", "W"];

function buildTransliterationMaps() {
  const seraMap = {};
  const feligMap = {};

  for (const fam of BASE_FAMILIES) {
    fam.chars.forEach((ch, idx) => {
      const v = ORDER_VOWELS[idx];
      feligMap[ch] = `${fam.felig}${v}`;
      seraMap[ch] = `${fam.sera}${v}`;
    });
  }

  for (const vfam of VOWEL_FAMILIES) {
    vfam.chars.forEach((ch, idx) => {
      feligMap[ch] = vfam.values[idx];
      seraMap[ch] = vfam.values[idx];
    });
  }

  for (const lser of LABIALIZED_SERIES) {
    lser.chars.forEach((ch, idx) => {
      const v = LABIALIZED_VOWELS[idx];
      feligMap[ch] = `${lser.base}${v}`;
      seraMap[ch] = `${lser.base}${v}`;
    });
  }

  return { seraMap, feligMap };
}

function buildNormalizationConfig() {
  const charMap = {};
  const mapOrders = (sources, targets) => {
    sources.forEach((src, i) => {
      if (src !== targets[i]) {
        charMap[src] = targets[i];
      }
    });
  };

  // Canonical targets: ሀ, ሰ, አ, ጸ (all 7 orders + labialized where applicable)
  const hTarget = ["ሀ", "ሁ", "ሂ", "ሀ", "ሄ", "ህ", "ሆ"];
  mapOrders(["ሐ", "ሑ", "ሒ", "ሓ", "ሔ", "ሕ", "ሖ"], hTarget);
  mapOrders(["ኀ", "ኁ", "ኂ", "ኃ", "ኄ", "ኅ", "ኆ"], hTarget);
  charMap["ሃ"] = "ሀ";
  charMap["ሗ"] = "ኋ";

  mapOrders(
    ["ሠ", "ሡ", "ሢ", "ሣ", "ሤ", "ሥ", "ሦ", "ሧ"],
    ["ሰ", "ሱ", "ሲ", "ሳ", "ሴ", "ስ", "ሶ", "ሷ"],
  );

  mapOrders(
    ["ዐ", "ዑ", "ዒ", "ዓ", "ዔ", "ዕ", "ዖ"],
    ["አ", "ኡ", "ኢ", "አ", "ኤ", "እ", "ኦ"],
  );
  charMap["ኣ"] = "አ";

  mapOrders(
    ["ፀ", "ፁ", "ፂ", "ፃ", "ፄ", "ፅ", "ፆ"],
    ["ጸ", "ጹ", "ጺ", "ጻ", "ጼ", "ጽ", "ጾ"],
  );

  // Note: ኸ family is intentionally NOT mapped to ሀ

  const labializedMap = {
    ሏ: "ሉዋ",
    ሟ: "ሙዋ",
    ሯ: "ሩዋ",
    ሷ: "ሱዋ",
    ሿ: "ሹዋ",
    ቋ: "ቁዋ",
    ቧ: "ቡዋ",
    ቷ: "ቱዋ",
    ቿ: "ቹዋ",
    ኗ: "ኑዋ",
    ዟ: "ዙዋ",
    ዧ: "ዡዋ",
    ዷ: "ዱዋ",
    ጇ: "ጁዋ",
    ጧ: "ጡዋ",
    ጯ: "ጩዋ",
    ጿ: "ጹዋ",
    ፏ: "ፉዋ",
    ኋ: "ሁዋ",
    ሗ: "ሁዋ",
    ጓ: "ጉዋ",
    ኳ: "ኩዋ",
    ቈ: "ቁወ",
    ኰ: "ኩወ",
    ጐ: "ጉወ",
  };

  return {
    char_map: charMap,
    labialized_map: labializedMap,
    expand_labialized: false,
    gemination_threshold: 3,
    gemination_collapse_to: 1,
  };
}

function updateStemmerConfig(stemmer) {
  const extraPrefixes = ["ት"];
  const extraSuffixes = [
    "ኣለች",
    "ኣለሁ",
    "ኣለን",
    "ኣለህ",
    "ኣለሽ",
    "ኣላችሁ",
    "እዋል",
    "ዋል",
    "ሁ",
    "ቷ",
    "ቱዋ",
    "ኣት",
  ];

  const prefixes = Array.from(new Set([...(stemmer.prefixes || []), ...extraPrefixes]));
  const suffixes = Array.from(new Set([...(stemmer.suffixes || []), ...extraSuffixes]));

  // Trimmed to genuinely irregular / multi-word proper nouns
  const protected_words = ["ኢትዮጵያ", "አፍሪካ", "አዲስ አበባ", "ዳቦ"];

  const lexicon = [
    "አዲስ",
    "አበባ",
    "ከተማ",
    "መኪና",
    "ጊዜ",
    "አለም",
    "ሀኪም",
    "በጣም",
    "እንጀራ",
    "ስራ",
    "ልጅ",
    "ቤት",
    "ሰው",
    "ሀገር",
    "መጽሀፍ",
    "ትምህርት",
    "ጎረቤት",
    "ውል",
    "ቅጠል",
    "ወጥ",
    "ቋንቋ",
    "ሰላም",
    "አመት",
    "በፊት",
    "ፊት",
    "መስሪያ",
    "ተጨማሪ",
    "እንስሳ",
    "አንድ",
    "ሁለት",
    "ሶስት",
    "አራት",
    "አምስት",
    "ስድስት",
    "ሰባት",
    "ስምንት",
    "ዘጠኝ",
    "አስር",
    "ሀያ",
    "ሰላሳ",
    "አርባ",
    "ሀምሳ",
    "ስልሳ",
    "ሰባ",
    "ሰማንያ",
    "ዘጠና",
    "መቶ",
    "ሺህ",
    "በላ",
    "ሄደ",
    "ሄድ",
    "መጣ",
    "ሰጠ",
    "ጻፈ",
    "አነበበ",
    "ነገረ",
    "ወደደ",
    "ጠቀመ",
    "ከበደ",
    "በለጠ",
    "በቀለ",
    "ተሾመ",
    "ሰለሞን",
    "ደብዳቤ",
    "ከፈለ",
    "ከሰረ",
    "አደረገ",
    "ለመለመ",
    "ሰደበ",
    "ፈለገ",
    "ቀደደ",
    "ሸፈነ",
    "መከረ",
    "መሰለ",
    "ፎከረ",
    "ጠቢብ",
    "ጠባብ",
  ];

  return {
    prefixes,
    suffixes,
    protected_words,
    lexicon,
    min_single_affix_stem_length: 3,
    suffix_rewrites: stemmer.suffix_rewrites || { ዎ: "ኦ" },
    extra_cv_suffixes: ["ewal", "tWa", "tuWa", "Wa"],
  };
}

function updateTokenizationConfig(tok, charMap) {
  const typoFixes = {
    "ለዶ/ር": ["ለዶክተር"],
    "ቅ/ጽ": ["ቅርንጫፍ", "ጽህፈት", "ቤቶች"],
    "ቅ/ጽ/ቤቱን": ["ቅርንጫፍ", "ጽህፈት", "ቤቱን"],
    "ቅ/ጽ/ቤት": ["ቅርንጫፍ", "ጽህፈት", "ቤት"],
    "ቅ/ጽ/ቤቶች": ["ቅርንጫፍ", "ጽህፈት", "ቤቶች"],
    "ቅ/ጽ/ቤቶችና": ["ቅርንጫፍ", "ጽህፈት", "ቤቶችና"],
    "ም/ቤት": ["ምክር", "ቤት"],
    "አ/አ": ["አዲስ", "አበባ"],
    "ጠ/ሚንስትር": ["ጠቅላይ", "ሚኒስትር"],
    "ጠ/ም/ቤታችን": ["ጠቅላይ", "ምክር", "ቤታችን"],
  };

  const removeKeys = new Set([
    "ዓም",
    "ግርማ/ልምጭ",
    "ፌ/ደ/አ/ወ",
    "አ/ኢ",
    "መርዕድጦቢያጋዜጣና/መጽ",
    "ወ/ቂርቆስጦቢያጋዜጣና/መጽ",
    "ፀጋዬጦቢያጋዜጣና/መጽ",
    "ጠ/ሚኒስትሩአያይዘውም",
    "የጅቡቲውየውጪ/ጉ/ሚ/ር",
    "ይችላልው/ጉ/ሚ",
    "ሰዓትም/ሊ/መንበር",
    "ተሾሙ/ወረዱ",
    "ነው/ናት",
    "ሊማትድ/ካናዳ",
  ]);

  const normChar = (c) => charMap[c] || c;
  const cleanedExceptions = {};
  for (const [k, v] of Object.entries(tok.exceptions || {})) {
    if (removeKeys.has(k)) continue;
    const val = typoFixes[k] || v;
    // Must contain abbreviation separator
    if (!/[./-]/.test(k)) continue;
    // Key first 2 chars (normalized) must include first char of expansion[0]
    const kChars = Array.from(k).slice(0, 3).map(normChar);
    const expFirst = val[0] ? normChar(Array.from(val[0])[0]) : "";
    if (!expFirst || !kChars.includes(expFirst)) continue;
    cleanedExceptions[k] = val;
  }

  return {
    split_on_spaces: true,
    sentence_boundaries: ["።", "፧", "፨", "፡፡", "?", "!", "."],
    punctuation: ["፣", "፤", "፥", "፦", "«", "»", ",", "(", ")", "\""],
    exceptions: cleanedExceptions,
  };
}

function buildFunctionStopwords() {
  // Function words only: pronouns, conjunctions, prepositions, postpositions,
  // demonstratives, interrogatives, copulas/auxiliaries, discourse connectives.
  return [
    "ሁሉ",
    "ሁሉም",
    "ሁሉንም",
    "ሁለቱም",
    "ሆነ",
    "ሆኑ",
    "ሆኖ",
    "ሆኖም",
    "ሆይ",
    "ለምን",
    "ላይ",
    "ሌላ",
    "ሌሎች",
    "መቸ",
    "መቸም",
    "መቼ",
    "ማነው",
    "ማናቸውም",
    "ማን",
    "ማንም",
    "ማንን",
    "ማንኛውም",
    "ምነው",
    "ምናልባት",
    "ምን",
    "ምንም",
    "ምንድን",
    "ምክንያቱም",
    "ራሱ",
    "ራሳችሁ",
    "ራሴ",
    "ራስህ",
    "ራሷ",
    "ሲሆን",
    "ሳይሆን",
    "ስለ",
    "ስለሆነ",
    "ስለሚሆን",
    "ስለዚህ",
    "ስንት",
    "በላይ",
    "በመሆኑም",
    "በቀር",
    "በተለይ",
    "በተመለከተ",
    "በታች",
    "በኋላ",
    "በነ",
    "በኩል",
    "በውስጥ",
    "በዚህ",
    "በየ",
    "ቢሆን",
    "ቢሆንም",
    "ባለ",
    "ባሻገር",
    "ብቻ",
    "ብቻውን",
    "ብዙ",
    "ታዲያ",
    "ኋላ",
    "ነህ",
    "ነሽ",
    "ነበረ",
    "ነበረች",
    "ነበሩ",
    "ነበር",
    "ነት",
    "ነች",
    "ነን",
    "ነኝ",
    "ነው",
    "ነዋ",
    "ናት",
    "ናቸው",
    "አሁን",
    "አለ",
    "አለኝ",
    "አለው",
    "አሉ",
    "አልነበረም",
    "አንተ",
    "አንቺ",
    "አንች",
    "አንዱ",
    "አንዳች",
    "አንዳንድ",
    "አንዴ",
    "አዎ",
    "አዎን",
    "አይ",
    "አይደለም",
    "አይደል",
    "እረ",
    "እራሳቸው",
    "እራሳችን",
    "እርስዎ",
    "እርሷ",
    "እሱ",
    "እሱን",
    "እሳቸው",
    "እስቲ",
    "እስከ",
    "እስኪ",
    "እስካሁን",
    "እሷ",
    "እነ",
    "እነሱ",
    "እነሱን",
    "እነዚህ",
    "እነዚያ",
    "እና",
    "እናም",
    "እናንተ",
    "እኔ",
    "እኔም",
    "እንኳ",
    "እንደ",
    "እንደገና",
    "እንዲሁም",
    "እንዴ",
    "እንዴት",
    "እንጂ",
    "እኛ",
    "እኮ",
    "እዚህ",
    "እዚሁ",
    "እዚያ",
    "እየ",
    "እያንዳንዱ",
    "እያንዳንዷ",
    "ከሆነ",
    "ከላይ",
    "ከመካከል",
    "ከታች",
    "ከቶ",
    "ከኋላ",
    "ከነ",
    "ከውስጥ",
    "ከዚያ",
    "ከጋራ",
    "ከፊት",
    "ወይ",
    "ወይም",
    "ወይስ",
    "ወደ",
    "ወዲህ",
    "ወዲያ",
    "ወዴት",
    "ውስጥ",
    "ውጪ",
    "ዘንድ",
    "ያለ",
    "ያለው",
    "ያሉ",
    "ይሁን",
    "ይሄ",
    "ይህ",
    "ይህን",
    "ይሆናል",
    "ይሆን",
    "ይልቅ",
    "ይች",
    "ይኸ",
    "ይኽ",
    "ደግሞ",
    "ድረስ",
    "ገና",
    "ጋራ",
    "ጋር",
    "ግን",
  ];
}

const pack = JSON.parse(fs.readFileSync(amJsonPath, "utf8"));
const { seraMap, feligMap } = buildTransliterationMaps();
pack.normalization = buildNormalizationConfig();
pack.tokenization = updateTokenizationConfig(pack.tokenization || {}, pack.normalization.char_map);
pack.stopwords = buildFunctionStopwords();
pack.stemmer = updateStemmerConfig(pack.stemmer || {});
pack.transliteration.sera.map = seraMap;
pack.transliteration.felig.map = feligMap;

const serialized = JSON.stringify(pack, null, 2) + "\n";
fs.writeFileSync(amJsonPath, serialized, "utf8");
fs.writeFileSync(pyAmJsonPath, serialized, "utf8");

console.log(
  `Generated normalization (char_map: ${Object.keys(pack.normalization.char_map).length}, labialized_map: ${Object.keys(pack.normalization.labialized_map).length}) and transliteration maps (sera: ${Object.keys(seraMap).length}, felig: ${Object.keys(feligMap).length}) into am.json.`,
);
