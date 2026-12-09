# Linguistic Decisions Requiring Native-Speaker Review

Each item records the default chosen during the NLP correctness pass, the alternative, and the rationale.

---

## Phase 1: Transliterator (`felig` & `sera` maps)

1. **`ሃ`, `ሓ`, `ኃ`, `ኻ` mapping in `felig`**:
   - **Default chosen**: `ሃ → ha`, `ሓ → ha`, `ኃ → ha`, `ኻ → Ka` (consistent 4th-order `-a` vowel).
   - **Alternative**: Keep legacy `ሃ/ሓ/ኃ/ኻ → he` (4th order indistinguishable from 1st order `ሀ/ሐ/ኀ`).
   - **Rationale**: In Ethiopic phonology and SERA, 4th-order `ሃ` is `-a` (`ha`), distinct from 1st-order `ሀ` (`he`). Mapping `ሃ → he` caused `ሃኪም → hekim` instead of `hakim`.

2. **`ዐ` family mapping in `felig` and `sera`**:
   - **Default chosen**: `ዐ→a, ዑ→u, ዒ→i, ዓ→a, ዔ→E, ዕ→I, ዖ→o` (matching `አ` family, no collision with `ኧ→e`).
   - **Alternative**: Distinguish `ዐ` with a leading apostrophe/backtick (e.g. `'a`, `'u`) in `sera`.
   - **Rationale**: In `felig` (used internally by the stemmer and search transliterator), `ዐ` and `አ` are homophonous in modern Amharic; previous mapping of `ዐ/ዓ/ዕ → e` collided with `ኧ` and corrupted `ዓለም → elem → ኧለም`.

3. **`ኸ` family mapping in `felig` and `sera`**:
   - **Default chosen**: `ኸ→Ke, ኹ→Ku, ኺ→Ki, ኻ→Ka, ኼ→KE, ኽ→K, ኾ→Ko`.
   - **Alternative**: Collapse `ኸ` to `h` (`he..ho`).
   - **Rationale**: `ኸ` is a velar/uvular fricative distinct from `ሀ` in Amharic (e.g. `ኸረ`), and `K` is the standard SERA representation.

4. **Unmapped character behavior**:
   - **Default chosen**: `onUnmapped: "passthrough"` (preserves Latin, quotes, hyphens, Ethiopic numerals `፩-፼`, punctuation).
   - **Alternative**: `"strip"` (legacy behavior, which silently deleted Latin words, hyphens, and Ethiopic numerals).
   - **Rationale**: Silently dropping characters loses data in mixed-script text; `"strip"` and `"error"` remain available as explicit options.

---

## Phase 2: Normalizer

1. **Canonical homophone targets (`char_map`)**:
   - **Default chosen**: Standard Amharic NLP convention across all 7 orders:
     - `ሐ/ኀ/ሃ → ሀ` (e.g. `ሐሑሒሓሔሕሖሗ → ሀሁሂሀሄህሆኋ`)
     - `ሠ → ሰ` (`ሠሡሢሣሤሥሦሧ → ሰሱሲሳሴስሶሷ`)
     - `ዐ/ኣ → አ` (`ዐዑዒዓዔዕዖ → አኡኢአኤእኦ`, `ኣ → አ`)
     - `ፀ → ጸ` (`ፀፁፂፃፄፅፆ → ጸጹጺጻጼጽጾ`)
   - **Alternative**: Legacy `ሀ → ሃ` and `ጸ → ፀ` (which were inverted from standard convention and missing orders 2–7 of `ጸ`).
   - **Rationale**: Standardizing on 1st-order `ሀ`, `ሰ`, `አ`, `ጸ` across all 7 orders ensures `መጽሐፍ` and `መፅሐፍ` normalize identically (`መጽሀፍ`) and `ኣዲስ ኣበባ` → `አዲስ አበባ`.

2. **`ኸ` family (`ኸ ኹ ኺ ኻ ኼ ኽ ኾ`)**:
   - **Default chosen**: **Not mapped** in `char_map`.
   - **Alternative**: Map `ኸ → ሀ`.
   - **Question for native-speaker review**: Should `ኸ` remain unmapped (distinct phoneme), or are there search scenarios where `ኸ/ሀ` should equate?

3. **Labialized expansion (`labialized_map`)**:
   - **Default chosen**: `expand_labialized: false` (opt-in via `{ expandLabialized: true }`), with missing `ጓ`, `ኳ`, `ቈ`, `ኰ`, `ጐ` added to the opt-in table.
   - **Alternative**: Expand `ቋንቋ → ቁዋንቁዋ` by default.
   - **Rationale**: Expanding standard labialized glyphs mutates valid Amharic orthography and breaks downstream stemming (`ልጅቷ` → `ልጅቱዋ` → `ልጅቱ`).

4. **Gemination / repetition collapse**:
   - **Default chosen**: Collapse runs of 3+ identical non-whitespace characters down to **1** (`gemination_threshold: 3`, `gemination_collapse_to: 1`), so `ሰላምምምም → ሰላም` while `አበበ` (2) is preserved.
   - **Alternative**: Collapse runs of 3+ down to 2 (`ሰላምም`).
   - **Rationale**: Ethiopic does not write gemination by doubling fidel characters; `ሰላምም` is invalid orthography.

---

## Phase 3: Stemmer

1. **`light` (default) vs `aggressive` modes & single-character affix guard**:
   - **Default chosen**: `mode: "light"`, `min_single_affix_stem_length: 3` (single-character prefixes/suffixes and `እን-` are only stripped if the remaining stem is >= 3 Ethiopic chars, or >= 2 chars when the remaining stem is in `lexicon`).
   - **Alternative**: `mode: "aggressive"` (allows stripping down to 2 chars regardless of lexicon).
   - **Rationale**: Prevents severe over-stemming on everyday words (`አዲስ→ዲስ`, `አበባ→በባ`, `ከተማ→ተማ`, `መኪና→መኪ`, `ጊዜ→ጊዝ`, `ዓለም→አለ`, `ሐኪም→ሀኪ`, `በጣም→በጣ`, `እንጀራ→ጀራ`).

2. **Trimmed `protected_words` vs `lexicon`**:
   - **Default chosen**: Reduced `protected_words` from 29 entries down to 4 genuinely irregular/multi-word proper nouns (`ኢትዮጵያ`, `አፍሪካ`, `አዲስ አበባ`, `ዳቦ`), moving regular words (`ትምህርት`, `ሀገር`, `መጽሀፍ`, `ጎረቤት`, `በላ`, `ከፈለ`, `ደብዳቤ`, `ለመለመ`, `ከሰረ`, `አደረገ`, `በለጠ`, etc.) into `stemmer.lexicon`.
   - **Alternative**: Keep all 29 words hardcoded in `protected_words`.
   - **Review needed**: Confirm the 4 `protected_words` and the 52-word starter `lexicon` in `packages/lang-am/am.json`.

3. **2-pass affix order & syllable-boundary guard**:
   - **Default chosen**: Suffix Pass 1 → Suffix Pass 2 → Prefix Pass 1 → Prefix Pass 2 (restricted to inner verbal markers `ተ`, `አል`, `አስ`, `አት`, `አን`, `አይ`, `ያስ`, `ት`, `ይ`, `እ`, `አ`, excluding outer prepositions `የ`, `በ`, `ከ`, `ለ`) → Reduplication (`XaX` / `CaCe`). Consonant-final prefixes (`መስ`, etc.) cannot split an Ethiopic CV syllable if the word does not start with that Ethiopic prefix (`መሳሰለ` is not split by `መስ`).
   - **Alternative**: Unlimited iterative stripping or 1-pass only.
   - **Rationale**: 2 passes handle standard multi-affix verbs (`ትሄዳለች→ሄድ`, `ተናግረዋል→ናግር`, `ልጆቻቸውን→ልጅ`) without over-stripping compounds (`ስለማይለወጥ→ለወጥ`).

---

## Phase 4: Lexical Analyzer & Tokenizers

1. **Tokenization `exceptions` cleanup**:
   - **Fixed typos**: `ለዶ/ር → ለዶክተር` (was `ለዶክርተር`), `ቅ/ጽ/ቤት → ቅርንጫፍ ጽህፈት ቤት` (was `ቅርንጫር`), `ም/ቤት → ምክር ቤት` (was `ምክር ቤተ`), `አ/አ → አዲስ አበባ` (was `ኣዲስ ኣበባ`), `ጠ/ሚንስትር → ጠቅላይ ሚኒስትር` (was `ሚኒስተር`), `ጠ/ም/ቤታችን → ጠቅላይ ምክር ቤታችን` (was `ቤቶችን`).
   - **Removed corrupted / non-abbreviation entries**: `ዓም` (plain word that corrupted `ዓምና` and `የዓምደ`), `ግርማ/ልምጭ → ኃይለ ልምጭ`, `ፌ/ደ/አ/ወ → ኃላፊነቱ የተወሰነ የግል ማህበር`, `አ/ኢ → አዲስ አበባ`, run-on OCR artifacts (`መርዕድጦቢያጋዜጣና/መጽ`, `ወ/ቂርቆስጦቢያጋዜጣና/መጽ`, `ፀጋዬጦቢያጋዜጣና/መጽ`, `ጠ/ሚኒስትሩአያይዘውም`, `የጅቡቲውየውጪ/ጉ/ሚ/ር`, `ይችላልው/ጉ/ሚ`, `ሰዓትም/ሊ/መንበር`), and slash-separated plain words (`ተሾሙ/ወረዱ`, `ነው/ናት`, `ሊማትድ/ካናዳ`).
   - **Review needed**: Confirm no valid abbreviations were dropped by the `validate-pack` heuristic (`[./-]` separator required + key prefix resembles expansion).

---

## Phase 5: Stopword Remover

1. **Function-words-only stopword list**:
   - **Default chosen**: Rebuilt `am.json` `stopwords` to 180 function words (pronouns, conjunctions, prepositions, postpositions, demonstratives, interrogatives, copulas/auxiliaries, discourse connectives).
   - **Removed content words, entities, sentiment words, and raw suffixes**: `ሀገር`, `ህዝብ`, `ልጅ`, `ሰው`, `ሰዎች`, `ስራ`, `መንግስት`, `ከተማ`, `ዜና`, `ችግር`, `ጥሩ`, `መልካም`, `ታላቅ`, `ትልቅ`, `ትክክል`, `ደስ`, `አመሰግናለሁ`, `ተማሪዎች`, `ዶክተር`, `ሴት`, `ወንድ`, `ብር`, `ቢቢሲ`, `የኢትዮጵያ`, `በኢትዮጵያ`, `ቀን`, `ሰአት`, `ነገ`, `ትላንት`, `ትናንት`, `ቦታ`, `ስም`, `ቁጥር`, `ጉዳይ`, `ድጋፍ`, `ክልል`, `ክፍል`, `ጊዜ`, `ግዜ`, `ነገር`, `ነገሮች`, `ነገሮችን`, `አቶ`, `ወይዘሮ`, `ወይዘሪት`, `ዎች`, `አችን`, `አቸው`, `አችሁ`, `አቸን`, `አችው`, `ኡት`, `ኢት`, `ኢዋ`, `ኢያ`, `ኣት`, `ኤል`, `ኤት`, `ኦት`, `ኦቸ`, `ኦች`, `ኧም`, `ኧት`, `ኧቸ`, `ኧች`, `አን`, `አት`, `አል`, `አስ`, `እን`, `እስክ`, `በት`, `ስም`, `ስር`, `ስት`, `ተጨማሪ`, `አስፈላጊ`, `ቀላል`, `ዋና`, `መልክ`, `ምሳሌ`, `ዘዴ`, `ድርጊቶች`, `ቤተሰቦችዎ`, `ለድርጊቶችዎ`, `በሰላም`, `አሜን`, `ጎሽ`, `ውይ`, `ወይኔ`, `እሽ`, `እባክህ`, `እባክሸ`, `እባክዎ`, `ይሞታል`, `ያሳዝናል`, `ጠፍቷል`, `ገልጸዋል`, `ገልጿል`, `ተገለጸ`, `ተገልጿል`, `ተጠናቅቋል`, `ተከናውኗል`, `ተናግረዋል`, `ብለዋል`, `ብላ`, `ብሎ`, `ብለህ`, `አስታወቀ`, `አስታውሰዋል`, `አስታውቀዋል`, `አሳሰበ`, `አሳስበዋል`, `አስረድተዋል`, `አስገነዘቡ`, `አስገንዝበዋል`, `አበራራ`, `አበራርተው`, `አብራርተዋል`, `አመልክተዋል`, `መግለጹን`, `የገለጹት`, `እንደተናገሩት`, `እንደተገለጸው`, `እንደአስረዱት`, `እንደገለጹት`, `ሲሉ`, `ሲል`, `ሲናገር`, `ይናገራሉ`, `ይገልጻል`, `ይገባል`, `ይታወሳል`, `ይሰማቸዋል`, `ያደርጋል`, `ያፈሳሉ`, `ይችላል`, `አላውቅም`, `አታውቅም`, `አደረገው`, `ማድረግ`, `መሥራት`, `መኖር`, `መሆን`, `መሆኑ`, `ማለት`, `ማለቱ`, `ተባለ`, `ተው`, `በለው`, `በል`, `በቃ`, `ለማለት`, `ለይ`, `በይ`, `አዊ`, `አዊት`, `አም`, `እግር`, `ዳር`, `ጉድ`, `ዝም`, `ቲም`, `ተራ`, `መላ`, `ልክ`, `ልዩ`, `አማካይ`, `አይነት`, `አንጻር`, `ወቅት`, `ወትሮ`, `ወደፊት`, `የወደፊቱ`, `ወዘተ`, `ደህና`, `ደሞ`, `ረገድ`, `ሳቢያ`, `በሰሞኑ`, `በስቲያ`, `ሰሞን`, `ሰሞኑን`, `ከሰሞኑ`, `የሰሞኑ`, `በርቷል`, `በርካታ`, `ተመሳሳይ`, `በተመሳሳይ`, `የተለያየ`, `የተለያዩ`, `የሚገኙ`, `የሚገኝ`, `የሚ`, `እጅግ`, `በጣም`, `ቶሎ`, `ከፍ`, `ዝቅ`, `ቸር` (and variants).
   - **Review needed**: Confirm the 180-word function-word list and whether any discourse/auxiliary word should be added or removed.

2. **Whole-token stopword removal**:
   - **Default chosen**: When a stopword (with optional `stopword_affixes` prefix/suffix) matches a token, remove the entire token rather than leaving orphaned `የ`/`ለ`/`በ`/`ም`/`ን`.

---

## Phase 6: Sentiment (Experimental)

1. **Trailing negation lookahead window**:
   - **Default chosen**: Scan up to `3` tokens ahead (`i + 1 .. i + 3`), stopping if another polarity word or intensifier intervenes.
   - **Alternative**: Sentence-wide trailing negation or `1`-token (`i + 1`) only.
2. **Forward negation & intensifier TTL**:
   - **Default chosen**: Expire `negateNext` and `pendingIntensifier` after `2` intervening non-polarity tokens (`negateNextTtl = 2`, `intensifierTtl = 2`).
   - **Alternative**: `1` token or `3` tokens, or resetting on punctuation only.
3. **Consonant-skeleton fallback for conjugated verbs**:
   - **Default chosen**: Match 3+ consonant skeletons (`felig_transliterate` stripped of vowels `[aeiuEoI]`) for lexicon entries and conjugated negative verbs (after stripping `አለመ/አል/አይ/አት/አን`, optional passive `ተ`, and negative suffixes `ኩም/ሁም/ችም/ንም/ውም/ም/ኩ/ሁ/ች/ን/ው`).
   - **Alternative**: Maintain explicit conjugated verb stems in `am.json` `sentiment.positive_words` / `negative_words` (safer against homograph skeleton collisions such as `ትልቅ` ↔ `ታላቅ`).

---

## Phase 7: Small Fixes (`number_converter`, `indexer`, `term_weighter`)

1. **Term-frequency (TF) normalization denominator**:
   - **Default chosen**: `tf = freq / corpus_word_count`, where `corpus_word_count` is the raw whitespace-split token count of the original document/query before stopword removal and stemming.
   - **Alternative**: Normalize by the post-filter indexed token count (sum of term frequencies after stopword removal). Keeping raw token count preserves backwards compatibility with existing `DocIndexData.corpus_word_count` consumers.






