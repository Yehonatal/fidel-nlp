import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.resolve(__dirname, "data");
const devDir = path.join(dataDir, "dev");
const testDir = path.join(dataDir, "test");

fs.mkdirSync(devDir, { recursive: true });
fs.mkdirSync(testDir, { recursive: true });

function writeJsonl(filePath, rows) {
  const content = rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
  fs.writeFileSync(filePath, content, "utf8");
}

/**
 * Deterministic stratified split (~40% dev, ~60% test) grouped by `keyFn`.
 */
function stratifiedSplit(items, keyFn) {
  const buckets = new Map();
  for (const item of items) {
    const k = keyFn(item);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(item);
  }
  const dev = [];
  const test = [];
  for (const list of buckets.values()) {
    list.forEach((item, idx) => {
      // indices 0, 2, 5, 7, ... -> dev (40%), rest -> test (60%)
      if (idx % 5 === 0 || idx % 5 === 2) {
        dev.push(item);
      } else {
        test.push(item);
      }
    });
  }
  return { dev, test };
}

// 1. Stemming from benchmark/data/gold_stems.json (340 real inflected words)
const goldStems = JSON.parse(fs.readFileSync(path.join(dataDir, "gold_stems.json"), "utf8"));
const stemRows = goldStems.map((row) => ({
  input: row.word,
  expected: row.expected_stem,
  category: row.category === "verb" ? "regular" : row.category,
  pos: row.pos,
  verified: row.verified,
}));
const stemSplit = stratifiedSplit(stemRows, (r) => `${r.category}:${r.pos}`);
writeJsonl(path.join(devDir, "stemming.jsonl"), stemSplit.dev);
writeJsonl(path.join(testDir, "stemming.jsonl"), stemSplit.test);

// 2. Normalization: natural Amharic sentences (no synthetic noise concatenation)
const normRows = [
  // Homophones (ሐ/ኀ/ሃ -> ሀ, ሠ -> ሰ, ዐ/ኣ -> አ, ፀ -> ጸ)
  { input: "ሐኪም ኀይሉ ወደ ሆስፒታል ሄደ።", expected: "ሀኪም ሀይሉ ወደ ሆስፒታል ሄደ።", category: "homophones" },
  { input: "መጽሐፍ እና መፅሐፍ ተመሳሳይ ናቸው።", expected: "መጽሀፍ እና መጽሀፍ ተመሳሳይ ናቸው።", category: "homophones" },
  {
    input: "ኣዲስ ኣበባ የኢትዮጵያ ዋና ከተማ ናት።",
    expected: "አዲስ አበባ የኢትዮጵያ ዋና ከተማ ናት።",
    category: "homophones",
  },
  {
    input: "ፀሐይ ስትወጣ ዓለም በብርሃን ትሞላለች።",
    expected: "ጸሀይ ስትወጣ አለም በብርሀን ትሞላለች።",
    category: "homophones",
  },
  { input: "ሠራተኞች በሥራ ቦታቸው ተገኙ።", expected: "ሰራተኞች በስራ ቦታቸው ተገኙ።", category: "homophones" },
  { input: "ዐይኑን ገልጦ ዓመቱን ሙሉ ሠራ።", expected: "አይኑን ገልጦ አመቱን ሙሉ ሰራ።", category: "homophones" },
  { input: "ኀይለኛ ዝናብ በሓምሌ ወር ዘነበ።", expected: "ሀይለኛ ዝናብ በሀምሌ ወር ዘነበ።", category: "homophones" },
  { input: "ጻድቁ ሰው ጸሎት አደረጉ።", expected: "ጻድቁ ሰው ጸሎት አደረጉ።", category: "homophones" },
  { input: "ሤራው በግልጽ ተጋለጠ።", expected: "ሴራው በግልጽ ተጋለጠ።", category: "homophones" },
  { input: "ዕድሜው ሃምሳ ዓመት ሆኗል።", expected: "እድሜው ሀምሳ አመት ሆኗል።", category: "homophones" },
  { input: "ሐሙስ ዕለት ጉባኤው ተጀመረ።", expected: "ሀሙስ እለት ጉባኤው ተጀመረ።", category: "homophones" },
  { input: "ንጉሡ አዋጁን አወጁ።", expected: "ንጉሱ አዋጁን አወጁ።", category: "homophones" },
  { input: "ፀጥታ በከተማው ሰፈነ።", expected: "ጸጥታ በከተማው ሰፈነ።", category: "homophones" },
  { input: "ኅብረተሰቡ በአንድነት ቆመ።", expected: "ህብረተሰቡ በአንድነት ቆመ።", category: "homophones" },
  { input: "ኣምና የተገነባው ድልድይ ተመረቀ።", expected: "አምና የተገነባው ድልድይ ተመረቀ።", category: "homophones" },
  { input: "ሓላፊው መግለጫ ሰጡ።", expected: "ሀላፊው መግለጫ ሰጡ።", category: "homophones" },
  { input: "ዐረፍተ ነገሩ በትክክል ተጻፈ።", expected: "አረፍተ ነገሩ በትክክል ተጻፈ።", category: "homophones" },
  { input: "ሥርዓቱ በሰላም ተጠናቀቀ።", expected: "ስርአቱ በሰላም ተጠናቀቀ።", category: "homophones" },
  { input: "ኆኅቱ በጧት ተከፈተ።", expected: "ሆህቱ በጧት ተከፈተ።", category: "homophones" },
  { input: "ፃዕዳ ቀለም ተቀባ።", expected: "ጻእዳ ቀለም ተቀባ።", category: "homophones" },

  // Gemination collapse (3+ -> 1)
  { input: "ሰላምምምም ለሁላችሁ ይሁን!", expected: "ሰላም ለሁላችሁ ይሁን!", category: "gemination" },
  { input: "በጣምምምም አመሰግናለሁህህህ።", expected: "በጣም አመሰግናለሁ።", category: "gemination" },
  { input: "እባክህህህህ ቶሎ ና።", expected: "እባክህ ቶሎ ና።", category: "gemination" },
  { input: "ጎሽሽሽሽ ጥሩ ሰራህ።", expected: "ጎሽ ጥሩ ሰራህ።", category: "gemination" },
  { input: "አቤትትትት እንዴት ያምራል!", expected: "አቤት እንዴት ያምራል!", category: "gemination" },
  { input: "ኧረረረረ ምን ተፈጠረ?", expected: "ኧረ ምን ተፈጠረ?", category: "gemination" },
  { input: "ዋውውውው ድንቅ ስራ ነው።", expected: "ዋው ድንቅ ስራ ነው።", category: "gemination" },
  { input: "እውነትትትት ነው ወይ?", expected: "እውነት ነው ወይ?", category: "gemination" },
  { input: "ይቅርታታታታ አድርግልኝ።", expected: "ይቅርታ አድርግልኝ።", category: "gemination" },
  { input: "ደስስስስ ይላል!", expected: "ደስ ይላል!", category: "gemination" },

  // Labialization preservation by default (expand_labialized = false)
  { input: "ቋንቋችንን እንጠብቅ።", expected: "ቋንቋችንን እንጠብቅ።", category: "labialization" },
  { input: "ጓደኛዬ ኳስ ይጫወታል።", expected: "ጓደኛዬ ኳስ ይጫወታል።", category: "labialization" },
  { input: "ሟች ቤተሰብ ተጽናና።", expected: "ሟች ቤተሰብ ተጽናና።", category: "labialization" },
  { input: "ኋላ ቀርነትን እናስወግድ።", expected: "ኋላ ቀርነትን እናስወግድ።", category: "labialization" },
  { input: "ኗሪዎች ስብሰባ ተቀመጡ።", expected: "ኗሪዎች ስብሰባ ተቀመጡ።", category: "labialization" },
  { input: "ጔደኞቼ ወደ ጔሮ ሄዱ።", expected: "ጔደኞቼ ወደ ጔሮ ሄዱ።", category: "labialization" },
  { input: "ሯጩ ውድድሩን አሸነፈ።", expected: "ሯጩ ውድድሩን አሸነፈ።", category: "labialization" },
  { input: "ቈንጆ ጧፍ አበራች።", expected: "ቈንጆ ጧፍ አበራች።", category: "labialization" },
  { input: "ኰረብታው ላይ ቆመ።", expected: "ኰረብታው ላይ ቆመ።", category: "labialization" },
  { input: "ጐበዝ ተማሪ ተሸለመ።", expected: "ጐበዝ ተማሪ ተሸለመ።", category: "labialization" },

  // Clean text (already canonical, including ኸ which must NOT be mapped)
  { input: "አዲስ አበባ ትልቅ ከተማ ናት።", expected: "አዲስ አበባ ትልቅ ከተማ ናት።", category: "clean" },
  { input: "ዛሬ ወደ ትምህርት ቤት ሄደ።", expected: "ዛሬ ወደ ትምህርት ቤት ሄደ።", category: "clean" },
  { input: "ኸረ እንዴት ነህ ወዳጄ?", expected: "ኸረ እንዴት ነህ ወዳጄ?", category: "clean" },
  { input: "ልጆች በመናፈሻው ውስጥ ይጫወታሉ።", expected: "ልጆች በመናፈሻው ውስጥ ይጫወታሉ።", category: "clean" },
  { input: "መልካም ዜና ለሁሉም ሰው።", expected: "መልካም ዜና ለሁሉም ሰው።", category: "clean" },
  { input: "ቡና እና ዳቦ ቀረበ።", expected: "ቡና እና ዳቦ ቀረበ።", category: "clean" },
  { input: "ኢትዮጵያ የታሪክ ሀገር ናት።", expected: "ኢትዮጵያ የታሪክ ሀገር ናት።", category: "clean" },
  { input: "ተማሪዎች መጽሀፍ ያነባሉ።", expected: "ተማሪዎች መጽሀፍ ያነባሉ።", category: "clean" },
  { input: "ነገ ጠዋት ስብሰባ አለ።", expected: "ነገ ጠዋት ስብሰባ አለ።", category: "clean" },
  { input: "ፍቅር እና ሰላም ይብዛ።", expected: "ፍቅር እና ሰላም ይብዛ።", category: "clean" },
];
const normSplit = stratifiedSplit(normRows, (r) => r.category);
writeJsonl(path.join(devDir, "normalization.jsonl"), normSplit.dev);
writeJsonl(path.join(testDir, "normalization.jsonl"), normSplit.test);

// 3. Sentence Tokenization (sentenceTokenize splits on boundary punctuation and omits the boundary marker)
const tokRows = [
  // standard
  {
    input: "ዛሬ ጠዋት ዝናብ ዘነበ። ነገ ፀሐይ ይወጣል።",
    expected: ["ዛሬ ጠዋት ዝናብ ዘነበ", "ነገ ፀሐይ ይወጣል"],
    category: "standard",
  },
  { input: "እንዴት ነህ? ደህና ነኝ!", expected: ["እንዴት ነህ", "ደህና ነኝ"], category: "standard" },
  {
    input: "ስብሰባው መቼ ይጀመራል፧ በሦስት ሰዓት ይጀመራል።",
    expected: ["ስብሰባው መቼ ይጀመራል", "በሦስት ሰዓት ይጀመራል"],
    category: "standard",
  },
  {
    input: "የመጀመሪያው ክፍል አለቀ፨ ሁለተኛው ይቀጥላል።",
    expected: ["የመጀመሪያው ክፍል አለቀ", "ሁለተኛው ይቀጥላል"],
    category: "standard",
  },
  { input: "ሰላም ለሁሉም። ፍቅር ያሸንፋል።", expected: ["ሰላም ለሁሉም", "ፍቅር ያሸንፋል"], category: "standard" },
  {
    input: "መጽሐፉ ጠረጴዛ ላይ ነው። እባክህ አምጣው!",
    expected: ["መጽሐፉ ጠረጴዛ ላይ ነው", "እባክህ አምጣው"],
    category: "standard",
  },
  {
    input: "ተማሪዎች ወደ ክፍል ገቡ። መምህሩ ትምህርቱን ጀመረ።",
    expected: ["ተማሪዎች ወደ ክፍል ገቡ", "መምህሩ ትምህርቱን ጀመረ"],
    category: "standard",
  },
  {
    input: "ቡናው ጣፋጭ ነው። እንጀራውም ትኩስ ነው።",
    expected: ["ቡናው ጣፋጭ ነው", "እንጀራውም ትኩስ ነው"],
    category: "standard",
  },
  { input: "ማን መጣ? አበበ መጣ።", expected: ["ማን መጣ", "አበበ መጣ"], category: "standard" },
  { input: "ይህ ድንቅ ነው! በጣም ደስ ይላል።", expected: ["ይህ ድንቅ ነው", "በጣም ደስ ይላል"], category: "standard" },

  // word_separator (single ፡ must NOT split sentences; double ፡፡ DOES split)
  {
    input: "ሰላም፡ ዓለም። እንደምን፡ አለህ?",
    expected: ["ሰላም፡ ዓለም", "እንደምን፡ አለህ"],
    category: "word_separator",
  },
  {
    input: "አዲስ፡ አበባ፡ ውብ፡ ከተማ፡ ናት።",
    expected: ["አዲስ፡ አበባ፡ ውብ፡ ከተማ፡ ናት"],
    category: "word_separator",
  },
  {
    input: "ልጁ፡ መጽሐፍ፡ አነበበ። እህቱም፡ ጻፈች።",
    expected: ["ልጁ፡ መጽሐፍ፡ አነበበ", "እህቱም፡ ጻፈች"],
    category: "word_separator",
  },
  {
    input: "ቀኑ፡ ረጅም፡ ነበር፡፡ አሁን፡ ግን፡ መሽቷል።",
    expected: ["ቀኑ፡ ረጅም፡ ነበር", "አሁን፡ ግን፡ መሽቷል"],
    category: "word_separator",
  },
  { input: "ሐኪም፡ ኀይሉ፡ መጡ።", expected: ["ሐኪም፡ ኀይሉ፡ መጡ"], category: "word_separator" },
  {
    input: "ስራ፡ ክቡር፡ ነው። ሰው፡ በስራው፡ ይከበራል።",
    expected: ["ስራ፡ ክቡር፡ ነው", "ሰው፡ በስራው፡ ይከበራል"],
    category: "word_separator",
  },

  // abbreviation
  {
    input: "በ2016 ዓ.ም. ት/ቤት ሄዱ። ጉዞው ጥሩ ነበር።",
    expected: ["በ2016 ዓ.ም. ት/ቤት ሄዱ", "ጉዞው ጥሩ ነበር"],
    category: "abbreviation",
  },
  {
    input: "ዶ/ር አበበ እና ወ/ሮ አልማዝ ተገኙ። ስብሰባው ተሳካ።",
    expected: ["ዶ/ር አበበ እና ወ/ሮ አልማዝ ተገኙ", "ስብሰባው ተሳካ"],
    category: "abbreviation",
  },
  { input: "ጠ/ሚሩ አዲስ መግለጫ ሰጡ።", expected: ["ጠ/ሚሩ አዲስ መግለጫ ሰጡ"], category: "abbreviation" },
  {
    input: "ፕ/ር ካሳ በአ.አ. ዩኒቨርሲቲ ያስተምራሉ።",
    expected: ["ፕ/ር ካሳ በአ.አ. ዩኒቨርሲቲ ያስተምራሉ"],
    category: "abbreviation",
  },
  {
    input: "ዓምና በ2015 ዓ.ም. ተመረቁ። አሁን ይሰራሉ።",
    expected: ["ዓምና በ2015 ዓ.ም. ተመረቁ", "አሁን ይሰራሉ"],
    category: "abbreviation",
  },
  {
    input: "የዓምደ ጽዮን ታሪክ በምዕ. 3 ተጽፏል።",
    expected: ["የዓምደ ጽዮን ታሪክ በምዕ. 3 ተጽፏል"],
    category: "abbreviation",
  },
];
const tokSplit = stratifiedSplit(tokRows, (r) => r.category);
writeJsonl(path.join(devDir, "tokenization.jsonl"), tokSplit.dev);
writeJsonl(path.join(testDir, "tokenization.jsonl"), tokSplit.test);

// 4. Word Tokenization
const wordTokRows = [
  { input: "ሰላም፡ ዓለም፣ እንዴት ነህ?", expected: ["ሰላም", "ዓለም", "እንዴት", "ነህ"] },
  {
    input: "በ2016 ዓ.ም. ት/ቤት እና ወ/ሮ አበበች 3.14 ነጥብ አመጡ።",
    expected: ["በ2016", "ዓ.ም.", "ት/ቤት", "እና", "ወ/ሮ", "አበበች", "3.14", "ነጥብ", "አመጡ"],
  },
  { input: "አ.አ. በኢትዮጵያ ትልቅ ከተማ ናት።", expected: ["አ.አ.", "በኢትዮጵያ", "ትልቅ", "ከተማ", "ናት"] },
  { input: "ሐኪም፡ ኀይሉ፡ መጽሐፍ፡ ገዙ።", expected: ["ሐኪም", "ኀይሉ", "መጽሐፍ", "ገዙ"] },
  {
    input: "የገንዘብ፤ሚኒስቴር፤ም/ቤት፤አዋጅ(ቫት)፤ጸደቀ!",
    expected: ["የገንዘብ", "ሚኒስቴር", "ም/ቤት", "አዋጅ", "ቫት", "ጸደቀ"],
  },
  { input: "«ሰላም ለሁሉም» አሉ።", expected: ["ሰላም", "ለሁሉም", "አሉ"] },
  { input: "መቼ ይመጣል፧ አሁን፡፡", expected: ["መቼ", "ይመጣል", "አሁን"] },
  { input: "ዶ/ር ዳዊት የዓምደ ጽዮን መጽሐፍ አነበቡ፨", expected: ["ዶ/ር", "ዳዊት", "የዓምደ", "ጽዮን", "መጽሐፍ", "አነበቡ"] },
];
const wordTokSplit = stratifiedSplit(wordTokRows, () => "all");
writeJsonl(path.join(devDir, "word_tokenization.jsonl"), wordTokSplit.dev);
writeJsonl(path.join(testDir, "word_tokenization.jsonl"), wordTokSplit.test);

// 5. Stopwords
const stopRows = [
  { input: "እሱ እና እሷ ወደ ቤት ሄዱ", mustKeep: ["ቤት", "ሄዱ"], mustDrop: ["እሱ", "እና", "እሷ", "ወደ"] },
  { input: "ይህ መጽሀፍ በጣም ጥሩ ነው", mustKeep: ["መጽሀፍ", "ጥሩ"], mustDrop: ["ይህ", "ነው"] },
  { input: "ስለ ሀገር እና ስለ ህዝብ ተወያዩ", mustKeep: ["ሀገር", "ህዝብ", "ተወያዩ"], mustDrop: ["ስለ", "እና"] },
  { input: "የተጨማሪ እሴት ታክስ", mustKeep: ["የተጨማሪ", "እሴት", "ታክስ"], mustDrop: ["የ"] },
  { input: "ለተማሪዎች እና ለመምህራን", mustKeep: ["ለተማሪዎች", "ለመምህራን"], mustDrop: ["ለ", "እና"] },
  { input: "የመንግስት መግለጫ ወጣ", mustKeep: ["የመንግስት", "መግለጫ", "ወጣ"], mustDrop: ["የ"] },
  { input: "እንደ እኔ ሀሳብ ትክክል አይደለም", mustKeep: ["ሀሳብ", "ትክክል"], mustDrop: ["እንደ", "እኔ"] },
  { input: "ከከተማ እስከ ገጠር ተጓዙ", mustKeep: ["ከተማ", "ገጠር", "ተጓዙ"], mustDrop: ["እስከ"] },
  { input: "ስለዚህ ወደ ትምህርት ቤት ሄድን", mustKeep: ["ትምህርት", "ቤት", "ሄድን"], mustDrop: ["ስለዚህ", "ወደ"] },
  { input: "እነዚህ ልጆች በጣም ጎበዝ ናቸው", mustKeep: ["ልጆች", "ጎበዝ"], mustDrop: ["እነዚህ", "ናቸው"] },
];
const stopSplit = stratifiedSplit(stopRows, () => "all");
writeJsonl(path.join(devDir, "stopwords.jsonl"), stopSplit.dev);
writeJsonl(path.join(testDir, "stopwords.jsonl"), stopSplit.test);

// 6. Transliteration (injective round-trip cases)
const translitRows = [
  { input: "ሰላም", expectedLatin: "selam" },
  { input: "ኢትዮጵያ", expectedLatin: "ityoPya" },
  { input: "አዲስ", expectedLatin: "adis" },
  { input: "አበባ", expectedLatin: "abeba" },
  { input: "ከተማ", expectedLatin: "ketema" },
  { input: "መኪና", expectedLatin: "mekina" },
  { input: "ጊዜ", expectedLatin: "gizE" },
  { input: "እንጀራ", expectedLatin: "Injera" },
  { input: "ትምህርት", expectedLatin: "tImhrt" },
  { input: "ቤት", expectedLatin: "bEt" },
  { input: "ልጅ", expectedLatin: "lj" },
  { input: "ወንበር", expectedLatin: "wenber" },
  { input: "ጠረጴዛ", expectedLatin: "TerePEza" },
  { input: "ፍቅር", expectedLatin: "fqr" },
  { input: "ተስፋ", expectedLatin: "tesfa" },
  { input: "ብርሃን", expectedLatin: "brhan" },
];
const translitSplit = stratifiedSplit(translitRows, () => "all");
writeJsonl(path.join(devDir, "transliteration.jsonl"), translitSplit.dev);
writeJsonl(path.join(testDir, "transliteration.jsonl"), translitSplit.test);

// 7. Sentiment (Experimental)
const sentimentRows = [
  // Positive
  { input: "ይህ በጣም ጥሩ እና መልካም ዜና ነው።", expected: "positive" },
  { input: "ስኬታማ ልማት እና ሰላም ለሃገራችን።", expected: "positive" },
  { input: "ድንቅ ስራ ነው፣ በጣም አመሰግናለሁ!", expected: "positive" },
  { input: "ይህ ውብ እና አስደሳች ቀን ነው።", expected: "positive" },
  { input: "እጅግ ምርጥ ውጤት አመጡ።", expected: "positive" },
  { input: "ብሩህ ተስፋ እና ፍትህ ይሰፍናል።", expected: "positive" },
  { input: "ጎበዝ ተማሪ ስኬት አገኘ።", expected: "positive" },
  { input: "አሪፍ እና ጠቃሚ መጽሃፍ ነው።", expected: "positive" },
  { input: "በፍቅር እና በክብር ተቀበሉን።", expected: "positive" },
  { input: "ተደሰተ እና ድል አሸነፈ።", expected: "positive" },
  // Negative
  { input: "ይህ አሳዛኝ ችግር እና መጥፎ ውጤት ነው።", expected: "negative" },
  { input: "ይህ ጥሩ አይደለም።", expected: "negative" },
  { input: "አልወደደም እና በጣም ተበላሸ።", expected: "negative" },
  { input: "ከባድ ኪሳራ እና ውድቀት ደረሰ።", expected: "negative" },
  { input: "ሙስና እና ድህነት ትልቅ አደጋ ናቸው።", expected: "negative" },
  { input: "መልካም ዜና የለም።", expected: "negative" },
  { input: "ክፉ ስህተት እና ጉዳት አመጣ።", expected: "negative" },
  { input: "ፍርሃት እና ጭንቀት በዛ።", expected: "negative" },
  { input: "አሰልቺ እና ደካማ ዝግጅት ነው።", expected: "negative" },
  { input: "አልተደሰትኩም።", expected: "negative" },
  // Neutral
  { input: "ዛሬ ወደ ትምህርት ቤት ሄደ።", expected: "neutral" },
  { input: "መጽሃፉ ጠረጴዛ ላይ ተቀምጧል።", expected: "neutral" },
  { input: "በ2016 ዓ.ም. ስብሰባው ተካሄደ።", expected: "neutral" },
  { input: "ተማሪዎች ወደ ክፍል ገቡ።", expected: "neutral" },
  { input: "አዲስ አበባ የኢትዮጵያ ዋና ከተማ ናት።", expected: "neutral" },
  { input: "ሰዎች በገበያው ውስጥ ይገኛሉ።", expected: "neutral" },
  { input: "ነገ ጠዋት ስብሰባ ይኖራል።", expected: "neutral" },
  { input: "ልጁ በመኪና ወደ ስራ ሄደ።", expected: "neutral" },
  { input: "መንገዱ በዚህ ዓመት ተጠናቀቀ።", expected: "neutral" },
  { input: "ዜናው በራዲዮ ተሰማ።", expected: "neutral" },
];
const sentSplit = stratifiedSplit(sentimentRows, (r) => r.expected);
writeJsonl(path.join(devDir, "sentiment.jsonl"), sentSplit.dev);
writeJsonl(path.join(testDir, "sentiment.jsonl"), sentSplit.test);

console.log(
  `Generated dev/test splits in ${dataDir}: stemming (${stemSplit.dev.length} dev / ${stemSplit.test.length} test), ` +
    `normalization (${normSplit.dev.length}/${normSplit.test.length}), tokenization (${tokSplit.dev.length}/${tokSplit.test.length}), ` +
    `word_tokenization (${wordTokSplit.dev.length}/${wordTokSplit.test.length}), stopwords (${stopSplit.dev.length}/${stopSplit.test.length}), ` +
    `transliteration (${translitSplit.dev.length}/${translitSplit.test.length}), sentiment (${sentSplit.dev.length}/${sentSplit.test.length}).`,
);
