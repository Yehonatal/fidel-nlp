export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  info: string[];
}

export interface ValidationOptions {
  /** Promote informational linguistic lints (transliteration collisions, un-normalized homophones) to warnings. */
  pedantic?: boolean;
}

/**
 * Validates a language pack for schema correctness, cycle detection, and linguistic consistency.
 *
 * @param pack The language pack object to validate.
 * @param options Optional validation configuration (`{ pedantic?: boolean }`).
 * @returns A ValidationResult containing errors, warnings, and info diagnostics.
 */
export function validatePack(pack: any, options: ValidationOptions = {}): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const info: string[] = [];

  if (!pack || typeof pack !== "object" || Array.isArray(pack)) {
    errors.push("Language pack must be a valid JSON object.");
    return { isValid: false, errors, warnings, info };
  }

  // 1. Meta Validation (Required)
  if (!pack.meta || typeof pack.meta !== "object" || Array.isArray(pack.meta)) {
    errors.push("Missing or invalid meta block.");
  } else {
    const { name, code, script, native_name, unicode_ranges, version, authors } = pack.meta;
    if (typeof name !== "string" || !name) errors.push("meta.name must be a non-empty string.");
    if (typeof code !== "string" || !code) errors.push("meta.code must be a non-empty string.");
    if (typeof script !== "string" || !script) {
      errors.push("meta.script must be a non-empty string.");
    }
    if (native_name !== undefined && typeof native_name !== "string") {
      errors.push("meta.native_name must be a string.");
    }
    if (unicode_ranges !== undefined) {
      if (!Array.isArray(unicode_ranges)) {
        errors.push("meta.unicode_ranges must be an array of hex range strings.");
      } else {
        unicode_ranges.forEach((r: any, idx: number) => {
          if (typeof r !== "string" || !/^[0-9a-fA-F]{1,6}(-[0-9a-fA-F]{1,6})?$/.test(r)) {
            errors.push(
              `meta.unicode_ranges[${idx}] must be a valid hex range (e.g. '1200-137F').`,
            );
          } else {
            const [sHex, eHex] = r.split("-");
            const start = Number.parseInt(sHex, 16);
            const end = Number.parseInt(eHex ?? sHex, 16);
            if (start > end || end > 0x10ffff) {
              errors.push(`meta.unicode_ranges[${idx}] has invalid range bounds '${r}'.`);
            }
          }
        });
      }
    }
    if (version !== undefined && typeof version !== "string") {
      errors.push("meta.version must be a string.");
    }
    if (authors !== undefined) {
      if (!Array.isArray(authors)) {
        errors.push("meta.authors must be an array of strings.");
      } else {
        authors.forEach((a: any, idx: number) => {
          if (typeof a !== "string" || !a) {
            errors.push(`meta.authors[${idx}] must be a non-empty string.`);
          }
        });
      }
    }
  }

  // 2. Normalization Validation (Optional)
  if (pack.normalization !== undefined) {
    if (
      !pack.normalization ||
      typeof pack.normalization !== "object" ||
      Array.isArray(pack.normalization)
    ) {
      errors.push("normalization block must be an object.");
    } else {
      const {
        char_map,
        labialized_map,
        expand_labialized,
        gemination_threshold,
        gemination_collapse_to,
      } = pack.normalization;

      if (char_map !== undefined) {
        if (!char_map || typeof char_map !== "object" || Array.isArray(char_map)) {
          errors.push("normalization.char_map must be an object.");
        } else {
          validateMapObject("normalization.char_map", char_map, errors);
          detectMapCycles("normalization.char_map", char_map, errors);
          detectSelfMappings("normalization.char_map", char_map, warnings);
          detectMultiHopChains("normalization.char_map", char_map, warnings);
        }
      }

      if (labialized_map !== undefined) {
        if (
          !labialized_map ||
          typeof labialized_map !== "object" ||
          Array.isArray(labialized_map)
        ) {
          errors.push("normalization.labialized_map must be an object.");
        } else {
          validateMapObject("normalization.labialized_map", labialized_map, errors);
          detectMapCycles("normalization.labialized_map", labialized_map, errors);
          detectSelfMappings("normalization.labialized_map", labialized_map, warnings);
        }
      }

      if (expand_labialized !== undefined && typeof expand_labialized !== "boolean") {
        errors.push("normalization.expand_labialized must be a boolean.");
      }

      if (
        gemination_threshold !== undefined &&
        (typeof gemination_threshold !== "number" ||
          !Number.isFinite(gemination_threshold) ||
          gemination_threshold < 0)
      ) {
        errors.push("normalization.gemination_threshold must be a non-negative number.");
      }

      if (
        gemination_collapse_to !== undefined &&
        (typeof gemination_collapse_to !== "number" ||
          !Number.isFinite(gemination_collapse_to) ||
          gemination_collapse_to < 1 ||
          !Number.isInteger(gemination_collapse_to))
      ) {
        errors.push("normalization.gemination_collapse_to must be a positive integer.");
      }
    }
  }

  // 3. Tokenization Validation (Optional)
  if (pack.tokenization !== undefined) {
    if (
      !pack.tokenization ||
      typeof pack.tokenization !== "object" ||
      Array.isArray(pack.tokenization)
    ) {
      errors.push("tokenization block must be an object.");
    } else {
      const { split_on_spaces, sentence_boundaries, punctuation, exceptions } = pack.tokenization;

      if (split_on_spaces !== undefined && typeof split_on_spaces !== "boolean") {
        errors.push("tokenization.split_on_spaces must be a boolean.");
      }

      if (sentence_boundaries !== undefined) {
        validateStringArray("tokenization.sentence_boundaries", sentence_boundaries, errors);
      }

      if (punctuation !== undefined) {
        validateStringArray("tokenization.punctuation", punctuation, errors);
      }

      if (exceptions !== undefined) {
        if (!exceptions || typeof exceptions !== "object" || Array.isArray(exceptions)) {
          errors.push("tokenization.exceptions must be an object.");
        } else {
          for (const [key, val] of Object.entries(exceptions)) {
            if (!key) {
              errors.push("tokenization.exceptions contains an empty key.");
            }
            if (!Array.isArray(val)) {
              errors.push(`tokenization.exceptions['${key}'] must map to an array of strings.`);
            } else {
              val.forEach((word: any, idx: number) => {
                if (typeof word !== "string" || !word) {
                  errors.push(
                    `tokenization.exceptions['${key}'][${idx}] must be a non-empty string.`,
                  );
                }
              });
              if (val.length === 0) {
                warnings.push(`tokenization.exceptions['${key}'] maps to an empty array.`);
              } else {
                const charMap =
                  pack.normalization?.char_map && typeof pack.normalization.char_map === "object"
                    ? (pack.normalization.char_map as Record<string, string>)
                    : {};
                const normChar = (c: string) => charMap[c] ?? c;
                if (!/[./-]/.test(key)) {
                  errors.push(
                    `tokenization.exceptions['${key}'] must contain an abbreviation separator ('.', '/', or '-').`,
                  );
                } else {
                  const keyChars = Array.from(key).slice(0, 3).map(normChar);
                  const firstWord = typeof val[0] === "string" ? Array.from(val[0])[0] : "";
                  const expFirst = firstWord ? normChar(firstWord) : "";
                  if (expFirst && !keyChars.includes(expFirst)) {
                    errors.push(
                      `tokenization.exceptions['${key}'] expansion '${val.join(" ")}' does not resemble the abbreviation key.`,
                    );
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  // 4. Stopword Affixes Validation (Optional)
  if (pack.stopword_affixes !== undefined) {
    if (
      !pack.stopword_affixes ||
      typeof pack.stopword_affixes !== "object" ||
      Array.isArray(pack.stopword_affixes)
    ) {
      errors.push("stopword_affixes block must be an object.");
    } else {
      if (pack.stopword_affixes.prefixes !== undefined) {
        validateStringArray("stopword_affixes.prefixes", pack.stopword_affixes.prefixes, errors);
      }
      if (pack.stopword_affixes.suffixes !== undefined) {
        validateStringArray("stopword_affixes.suffixes", pack.stopword_affixes.suffixes, errors);
      }
    }
  }

  // 5. Stemmer Validation (Required)
  if (!pack.stemmer || typeof pack.stemmer !== "object" || Array.isArray(pack.stemmer)) {
    errors.push("Missing or invalid stemmer block.");
  } else {
    const {
      prefixes,
      suffixes,
      protected_words,
      lexicon,
      min_single_affix_stem_length,
      suffix_rewrites,
      extra_cv_suffixes,
    } = pack.stemmer;

    if (!Array.isArray(prefixes)) {
      errors.push("stemmer.prefixes must be an array of strings.");
    } else {
      validateStringArray("stemmer.prefixes", prefixes, errors);
      detectDuplicates("stemmer.prefixes", prefixes, warnings);
    }

    if (!Array.isArray(suffixes)) {
      errors.push("stemmer.suffixes must be an array of strings.");
    } else {
      validateStringArray("stemmer.suffixes", suffixes, errors);
      detectDuplicates("stemmer.suffixes", suffixes, warnings);
    }

    if (!Array.isArray(protected_words)) {
      errors.push("stemmer.protected_words must be an array of strings.");
    } else {
      validateStringArray("stemmer.protected_words", protected_words, errors);
      detectDuplicates("stemmer.protected_words", protected_words, warnings);
    }

    if (lexicon !== undefined) {
      validateStringArray("stemmer.lexicon", lexicon, errors);
      detectDuplicates("stemmer.lexicon", lexicon, warnings);
    }

    if (
      min_single_affix_stem_length !== undefined &&
      (typeof min_single_affix_stem_length !== "number" ||
        !Number.isInteger(min_single_affix_stem_length) ||
        min_single_affix_stem_length < 1)
    ) {
      errors.push("stemmer.min_single_affix_stem_length must be a positive integer.");
    }

    if (suffix_rewrites !== undefined) {
      if (
        !suffix_rewrites ||
        typeof suffix_rewrites !== "object" ||
        Array.isArray(suffix_rewrites)
      ) {
        errors.push("stemmer.suffix_rewrites must be an object.");
      } else {
        validateMapObject("stemmer.suffix_rewrites", suffix_rewrites, errors);
      }
    }

    if (extra_cv_suffixes !== undefined) {
      validateStringArray("stemmer.extra_cv_suffixes", extra_cv_suffixes, errors);
    }
  }

  // 6. Stopwords Validation (Required)
  if (!Array.isArray(pack.stopwords)) {
    errors.push("Missing or invalid stopwords array.");
  } else {
    validateStringArray("stopwords", pack.stopwords, errors);
    detectDuplicates("stopwords", pack.stopwords, warnings);

    // Cross-reference consistency: stopword in protected_words
    if (Array.isArray(pack.stemmer?.protected_words)) {
      const protectedSet = new Set(pack.stemmer.protected_words);
      for (const w of pack.stopwords) {
        if (protectedSet.has(w)) {
          warnings.push(`Word '${w}' is defined in both stopwords and stemmer.protected_words.`);
        }
      }
    }
  }

  // 7. Transliteration Validation (Required)
  if (
    !pack.transliteration ||
    typeof pack.transliteration !== "object" ||
    Array.isArray(pack.transliteration)
  ) {
    errors.push("Missing or invalid transliteration block.");
  } else {
    const charMap =
      pack.normalization?.char_map && typeof pack.normalization.char_map === "object"
        ? (pack.normalization.char_map as Record<string, string>)
        : {};

    for (const type of ["sera", "felig"] as const) {
      const block = pack.transliteration[type];
      if (!block || typeof block !== "object" || Array.isArray(block)) {
        errors.push(`Missing or invalid transliteration.${type} block.`);
      } else {
        if (typeof block.scheme !== "string" || !block.scheme) {
          errors.push(`transliteration.${type}.scheme must be a non-empty string.`);
        }
        if (!block.map || typeof block.map !== "object" || Array.isArray(block.map)) {
          errors.push(`transliteration.${type}.map must be an object.`);
        } else {
          validateMapObject(`transliteration.${type}.map`, block.map, errors);
          detectTransliterationCollisions(`transliteration.${type}.map`, block.map, charMap, info);
        }
      }
    }
  }

  // 8. Numbers Validation (Optional)
  if (pack.numbers !== undefined) {
    if (!pack.numbers || typeof pack.numbers !== "object" || Array.isArray(pack.numbers)) {
      errors.push("numbers block must be an object.");
    } else if (pack.numbers.ethiopic_to_arabic !== undefined) {
      const map = pack.numbers.ethiopic_to_arabic;
      if (!map || typeof map !== "object" || Array.isArray(map)) {
        errors.push("numbers.ethiopic_to_arabic must be an object.");
      } else {
        validateMapObject("numbers.ethiopic_to_arabic", map, errors);
        for (const [k, v] of Object.entries(map)) {
          if (typeof v === "string") {
            const parsed = Number(v);
            if (!(v.trim() && Number.isFinite(parsed)) || parsed <= 0) {
              errors.push(`numbers.ethiopic_to_arabic['${k}'] must be a positive numeric string.`);
            }
          }
        }
      }
    }
  }

  // 9. Sentiment & NER Validation
  if (pack.sentiment !== undefined) {
    if (!pack.sentiment || typeof pack.sentiment !== "object" || Array.isArray(pack.sentiment)) {
      errors.push("sentiment block must be an object.");
    } else {
      const {
        model,
        lexicon,
        positive_words,
        negative_words,
        negators,
        negation_prefixes,
        intensifiers,
        neutral_threshold,
      } = pack.sentiment;

      if (typeof model !== "string") {
        errors.push("sentiment.model must be a string.");
      }
      if (typeof lexicon !== "string") {
        errors.push("sentiment.lexicon must be a string.");
      }
      if (positive_words !== undefined) {
        validateNumericMap("sentiment.positive_words", positive_words, errors);
      }
      if (negative_words !== undefined) {
        validateNumericMap("sentiment.negative_words", negative_words, errors);
      }
      if (intensifiers !== undefined) {
        validateNumericMap("sentiment.intensifiers", intensifiers, errors);
      }
      if (negators !== undefined) {
        validateStringArray("sentiment.negators", negators, errors);
      }
      if (negation_prefixes !== undefined) {
        validateStringArray("sentiment.negation_prefixes", negation_prefixes, errors);
      }
      if (
        neutral_threshold !== undefined &&
        (typeof neutral_threshold !== "number" ||
          !Number.isFinite(neutral_threshold) ||
          neutral_threshold < 0 ||
          neutral_threshold > 1)
      ) {
        errors.push("sentiment.neutral_threshold must be a number between 0 and 1.");
      }
    }
  }

  if (pack.ner !== undefined) {
    if (!pack.ner || typeof pack.ner !== "object" || Array.isArray(pack.ner)) {
      errors.push("ner block must be an object.");
    } else {
      if (typeof pack.ner.model !== "string") {
        errors.push("ner.model must be a string.");
      }
      if (!Array.isArray(pack.ner.name_lists)) {
        errors.push("ner.name_lists must be an array of strings.");
      } else {
        pack.ner.name_lists.forEach((item: any, idx: number) => {
          if (typeof item !== "string") {
            errors.push(`ner.name_lists[${idx}] must be a string.`);
          }
        });
      }
    }
  }

  // 10. Informational check for un-normalized homophones in word lists
  const charMap =
    pack.normalization?.char_map && typeof pack.normalization.char_map === "object"
      ? (pack.normalization.char_map as Record<string, string>)
      : null;
  if (charMap) {
    if (Array.isArray(pack.stopwords)) {
      detectUnnormalizedWords("stopwords", pack.stopwords, charMap, info);
    }
    if (Array.isArray(pack.stemmer?.protected_words)) {
      detectUnnormalizedWords(
        "stemmer.protected_words",
        pack.stemmer.protected_words,
        charMap,
        info,
      );
    }
  }

  if (options.pedantic && info.length > 0) {
    warnings.push(...info);
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    info,
  };
}

function validateStringArray(name: string, arr: any, errors: string[]) {
  if (!Array.isArray(arr)) {
    errors.push(`${name} must be an array of strings.`);
    return;
  }
  arr.forEach((item: any, idx: number) => {
    if (typeof item !== "string" || item.length === 0) {
      errors.push(`${name}[${idx}] must be a non-empty string.`);
    }
  });
}

function validateMapObject(name: string, obj: Record<string, any>, errors: string[]) {
  for (const [key, val] of Object.entries(obj)) {
    if (!key) {
      errors.push(`${name} contains an empty key.`);
    }
    if (typeof val !== "string") {
      errors.push(`${name}['${key}'] must map to a string value.`);
    }
  }
}

function validateNumericMap(name: string, obj: any, errors: string[]) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    errors.push(`${name} must be an object mapping terms to numbers.`);
    return;
  }
  for (const [key, val] of Object.entries(obj)) {
    if (!key) {
      errors.push(`${name} contains an empty key.`);
    }
    if (typeof val !== "number" || !Number.isFinite(val)) {
      errors.push(`${name}['${key}'] must map to a finite number.`);
    }
  }
}

function detectMapCycles(name: string, obj: Record<string, any>, errors: string[]) {
  for (const startKey of Object.keys(obj)) {
    let current: any = startKey;
    const visited = new Set<string>();
    const path: string[] = [];
    while (typeof current === "string" && current in obj) {
      if (visited.has(current)) {
        errors.push(`Cyclic mapping path detected in ${name}: ${path.join(" -> ")} -> ${current}`);
        break;
      }
      visited.add(current);
      path.push(current);
      current = obj[current];
    }
  }
}

function detectSelfMappings(name: string, obj: Record<string, any>, warnings: string[]) {
  for (const [key, val] of Object.entries(obj)) {
    if (key === val) {
      warnings.push(`Redundant self-mapping detected in ${name}: '${key}' -> '${val}'.`);
    }
  }
}

function detectMultiHopChains(name: string, obj: Record<string, any>, warnings: string[]) {
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val === "string" && key !== val && val in obj && obj[val] !== val) {
      warnings.push(
        `Multi-hop chain in ${name}: '${key}' -> '${val}' -> '${obj[val]}' (single-pass normalizers will stop at '${val}').`,
      );
    }
  }
}

function detectTransliterationCollisions(
  name: string,
  map: Record<string, any>,
  charMap: Record<string, string>,
  info: string[],
) {
  const seenLatin = new Map<string, string>();
  for (const [key, val] of Object.entries(map)) {
    if (typeof val !== "string" || !val || key in charMap) continue;
    const existing = seenLatin.get(val);
    if (existing !== undefined && existing !== key) {
      info.push(
        `Transliteration collision in ${name}: canonical '${existing}' and '${key}' both map to '${val}'.`,
      );
    } else {
      seenLatin.set(val, key);
    }
  }
}

function detectUnnormalizedWords(
  name: string,
  words: any[],
  charMap: Record<string, string>,
  info: string[],
) {
  for (const word of words) {
    if (typeof word !== "string" || !word) continue;
    for (const ch of word) {
      if (ch in charMap) {
        info.push(
          `Word '${word}' in ${name} contains un-normalized homophone '${ch}' (mapped to '${charMap[ch]}').`,
        );
        break;
      }
    }
  }
}

function detectDuplicates(name: string, arr: any[], warnings: string[]) {
  const seen = new Set<any>();
  for (const item of arr) {
    if (seen.has(item)) {
      warnings.push(`Duplicate item '${item}' found in ${name}.`);
    }
    seen.add(item);
  }
}

function fixStringArray(arr: any[]): { next: any[]; fixed: number } {
  let fixed = 0;
  const nonEmpty = arr.filter((item) => {
    if (typeof item === "string" && item.length === 0) {
      fixed++;
      return false;
    }
    return true;
  });
  const deduped = Array.from(new Set(nonEmpty));
  fixed += nonEmpty.length - deduped.length;
  return { next: deduped, fixed };
}

/**
 * Automatically fixes common warnings and minor consistency issues in a language pack
 * without mutating the input object.
 *
 * @param pack The language pack object to fix.
 * @returns An object containing the fixed pack clone and the count of fixed items.
 */
export function fixPack(pack: any): { fixedPack: any; fixedCount: number } {
  if (!pack || typeof pack !== "object" || Array.isArray(pack)) {
    return { fixedPack: pack, fixedCount: 0 };
  }

  const fixedPack = structuredClone(pack);
  let fixedCount = 0;

  // 1. Remove self-mappings & flatten acyclic multi-hop chains in normalization maps
  if (fixedPack.normalization?.char_map && typeof fixedPack.normalization.char_map === "object") {
    const cm = fixedPack.normalization.char_map as Record<string, any>;
    for (const [k, v] of Object.entries(cm)) {
      if (k === v) {
        delete cm[k];
        fixedCount++;
      }
    }
    // Follow each chain with a visited set so cycles of any length are left untouched
    const resolved = new Map<string, string>();
    for (const startKey of Object.keys(cm)) {
      const startVal = cm[startKey];
      if (typeof startVal !== "string" || !(startVal in cm)) continue;
      const visited = new Set<string>([startKey]);
      let curr = startVal;
      let isCycle = false;
      while (typeof curr === "string" && curr in cm) {
        if (visited.has(curr)) {
          isCycle = true;
          break;
        }
        visited.add(curr);
        const next = cm[curr];
        if (typeof next !== "string") break;
        curr = next;
      }
      if (!isCycle && curr !== startVal) {
        resolved.set(startKey, curr);
      }
    }
    for (const [k, finalTarget] of resolved.entries()) {
      cm[k] = finalTarget;
      fixedCount++;
    }
  }

  if (
    fixedPack.normalization?.labialized_map &&
    typeof fixedPack.normalization.labialized_map === "object"
  ) {
    const lm = fixedPack.normalization.labialized_map as Record<string, any>;
    for (const [k, v] of Object.entries(lm)) {
      if (k === v) {
        delete lm[k];
        fixedCount++;
      }
    }
  }

  // 2. Clean & deduplicate stemmer arrays
  if (fixedPack.stemmer && typeof fixedPack.stemmer === "object") {
    for (const field of ["prefixes", "suffixes", "protected_words", "lexicon"] as const) {
      if (Array.isArray(fixedPack.stemmer[field])) {
        const res = fixStringArray(fixedPack.stemmer[field]);
        fixedPack.stemmer[field] = res.next;
        fixedCount += res.fixed;
      }
    }
  }

  // 3. Clean & deduplicate tokenization arrays
  if (fixedPack.tokenization && typeof fixedPack.tokenization === "object") {
    for (const field of ["sentence_boundaries", "punctuation"] as const) {
      if (Array.isArray(fixedPack.tokenization[field])) {
        const res = fixStringArray(fixedPack.tokenization[field]);
        fixedPack.tokenization[field] = res.next;
        fixedCount += res.fixed;
      }
    }
  }

  // 4. Clean & deduplicate stopwords, then remove overlaps with protected_words
  if (Array.isArray(fixedPack.stopwords)) {
    const res = fixStringArray(fixedPack.stopwords);
    fixedPack.stopwords = res.next;
    fixedCount += res.fixed;

    if (Array.isArray(fixedPack.stemmer?.protected_words)) {
      const protectedSet = new Set(fixedPack.stemmer.protected_words);
      const before = fixedPack.stopwords.length;
      fixedPack.stopwords = fixedPack.stopwords.filter((w: string) => !protectedSet.has(w));
      fixedCount += before - fixedPack.stopwords.length;
    }
  }

  return { fixedPack, fixedCount };
}
