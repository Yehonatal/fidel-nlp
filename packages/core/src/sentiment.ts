import { normalize } from "./normalizer.js";
import { stem } from "./stemmer.js";
import { felig_transliterate } from "./transliterator.js";
import type { LanguagePack, SentimentLabel, SentimentResult } from "./types.js";
import { wordTokenize } from "./word_tokenizer.js";

const DEFAULT_CONJUGATED_NEG_PREFIXES = ["አለመ", "አል", "አይ", "አት", "አን"];
const CONJUGATED_NEG_SUFFIXES = ["ኩም", "ሁም", "ችም", "ንም", "ውም", "ም", "ኩ", "ሁ", "ች", "ን", "ው"];

interface CachedSentimentLexicon {
  positiveExact: Map<string, number>;
  negativeExact: Map<string, number>;
  positiveStemmed: Map<string, number>;
  negativeStemmed: Map<string, number>;
  positiveSkeleton: Map<string, number>;
  negativeSkeleton: Map<string, number>;
  stopwordSet: Set<string>;
  negatorSet: Set<string>;
  negationPrefixes: string[];
  trailingSuffixes: string[];
  intensifiers: Map<string, number>;
  neutralThreshold: number;
}

const sentimentCache = new WeakMap<LanguagePack, CachedSentimentLexicon>();

function toConsonantSkeleton(word: string, pack: LanguagePack): string {
  const latin = felig_transliterate(word, "am", pack);
  return latin.replace(/[aeiuEoI]/g, "");
}

function populateWeightedMaps(
  entries: Record<string, number> | undefined,
  stopwordSet: Set<string>,
  pack: LanguagePack,
): { exact: Map<string, number>; stemmed: Map<string, number>; skeleton: Map<string, number> } {
  const exact = new Map<string, number>();
  const stemmed = new Map<string, number>();
  const skeleton = new Map<string, number>();
  if (!entries) return { exact, stemmed, skeleton };

  for (const [rawKey, weight] of Object.entries(entries)) {
    if (!rawKey || !Number.isFinite(weight)) continue;
    const normKey = normalize(rawKey, pack);
    if (normKey && !exact.has(normKey)) {
      exact.set(normKey, weight);
    }
    const stemmedKey = stem(normKey, pack);
    if (
      stemmedKey &&
      stemmedKey.length >= 2 &&
      !stopwordSet.has(stemmedKey) &&
      !stemmed.has(stemmedKey)
    ) {
      stemmed.set(stemmedKey, weight);
    }
    if (normKey && !stopwordSet.has(normKey)) {
      const skel = toConsonantSkeleton(normKey, pack);
      if (skel.length >= 3 && !skeleton.has(skel)) {
        skeleton.set(skel, weight);
      }
    }
  }
  return { exact, stemmed, skeleton };
}

function getCachedSentiment(pack: LanguagePack): CachedSentimentLexicon {
  let cached = sentimentCache.get(pack);
  if (!cached) {
    const cfg = pack.sentiment;
    const stopwordSet = new Set<string>();
    for (const sw of pack.stopwords ?? []) {
      const norm = normalize(sw, pack);
      if (norm) stopwordSet.add(norm);
    }

    const pos = populateWeightedMaps(cfg?.positive_words, stopwordSet, pack);
    const neg = populateWeightedMaps(cfg?.negative_words, stopwordSet, pack);

    const negatorSet = new Set<string>();
    for (const negWord of cfg?.negators ?? []) {
      const norm = normalize(negWord, pack);
      if (norm) negatorSet.add(norm);
    }

    const rawNegPrefixes = [
      ...(cfg?.negation_prefixes ?? []),
      ...DEFAULT_CONJUGATED_NEG_PREFIXES,
    ];
    const negationPrefixes = Array.from(
      new Set(rawNegPrefixes.map((p) => normalize(p, pack)).filter(Boolean)),
    ).sort((a, b) => b.length - a.length);

    const trailingSuffixes = (pack.stopword_affixes?.suffixes ?? ["ም", "ን"])
      .map((s) => normalize(s, pack))
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);

    const intensifiers = new Map<string, number>();
    for (const [k, v] of Object.entries(cfg?.intensifiers ?? {})) {
      if (k && Number.isFinite(v)) {
        intensifiers.set(normalize(k, pack), v);
      }
    }

    const threshold = cfg?.neutral_threshold;
    const neutralThreshold =
      typeof threshold === "number" && Number.isFinite(threshold) && threshold >= 0
        ? threshold
        : 0.15;

    cached = {
      positiveExact: pos.exact,
      negativeExact: neg.exact,
      positiveStemmed: pos.stemmed,
      negativeStemmed: neg.stemmed,
      positiveSkeleton: pos.skeleton,
      negativeSkeleton: neg.skeleton,
      stopwordSet,
      negatorSet,
      negationPrefixes,
      trailingSuffixes,
      intensifiers,
      neutralThreshold,
    };
    sentimentCache.set(pack, cached);
  }
  return cached;
}

interface PolarityHit {
  delta: number;
  negatedByPrefix: boolean;
}

function lookupExactPolarity(token: string, cache: CachedSentimentLexicon): number | null {
  const posDirect = cache.positiveExact.get(token);
  if (posDirect !== undefined) return posDirect;
  const negDirect = cache.negativeExact.get(token);
  if (negDirect !== undefined) return -negDirect;
  return null;
}

function lookupBasePolarity(
  token: string,
  cache: CachedSentimentLexicon,
  pack: LanguagePack,
): number | null {
  const direct = lookupExactPolarity(token, cache);
  if (direct !== null) return direct;
  if (cache.stopwordSet.has(token)) return null;

  for (const sfx of cache.trailingSuffixes) {
    if (token.endsWith(sfx) && token.length > sfx.length + 1) {
      const stripped = token.slice(0, token.length - sfx.length);
      const hit = lookupExactPolarity(stripped, cache);
      if (hit !== null) return hit;
    }
  }

  const stemmed = stem(token, pack);
  if (stemmed && !cache.stopwordSet.has(stemmed)) {
    const exactStemHit = lookupExactPolarity(stemmed, cache);
    if (exactStemHit !== null) return exactStemHit;
    const posStem = cache.positiveStemmed.get(stemmed);
    if (posStem !== undefined) return posStem;
    const negStem = cache.negativeStemmed.get(stemmed);
    if (negStem !== undefined) return -negStem;
  }

  const skel = toConsonantSkeleton(token, pack);
  if (skel.length >= 3) {
    const posSkel = cache.positiveSkeleton.get(skel);
    if (posSkel !== undefined) return posSkel;
    const negSkel = cache.negativeSkeleton.get(skel);
    if (negSkel !== undefined) return -negSkel;
  }
  return null;
}

function lookupTokenPolarity(
  token: string,
  cache: CachedSentimentLexicon,
  pack: LanguagePack,
): PolarityHit | null {
  // 1. Exact token match takes highest precedence
  const direct = lookupExactPolarity(token, cache);
  if (direct !== null) {
    return { delta: direct, negatedByPrefix: false };
  }

  // 2. Check morphological negation prefixes (with optional passive ተ and negative suffixes)
  //    BEFORE stem() strips them (e.g. አልተደሰትኩም -> አል + ተ + ደሰት + ኩም, አይጠቅምም -> አይ + ጠቅም + ም)
  for (const prefix of cache.negationPrefixes) {
    if (token.startsWith(prefix) && token.length > prefix.length + 1) {
      const remainder = token.slice(prefix.length);
      const baseCandidates = [remainder];
      if (remainder.startsWith("ተ") && remainder.length > 2) {
        baseCandidates.push(remainder.slice(1));
      }
      for (const baseCand of baseCandidates) {
        const inner = lookupBasePolarity(baseCand, cache, pack);
        if (inner !== null) {
          return { delta: -inner, negatedByPrefix: true };
        }
        for (const sfx of CONJUGATED_NEG_SUFFIXES) {
          if (baseCand.endsWith(sfx) && baseCand.length > sfx.length + 1) {
            const stripped = baseCand.slice(0, baseCand.length - sfx.length);
            const strippedInner = lookupBasePolarity(stripped, cache, pack);
            if (strippedInner !== null) {
              return { delta: -strippedInner, negatedByPrefix: true };
            }
          }
        }
      }
    }
  }

  // 3. Fallback to stemmed / consonant-skeleton lookup (skipping stopwords)
  const stemmedHit = lookupBasePolarity(token, cache, pack);
  if (stemmedHit !== null) {
    return { delta: stemmedHit, negatedByPrefix: false };
  }
  return null;
}

/**
 * Performs schema-driven, negation-aware lexicon sentiment analysis on Ethiopic/Amharic text.
 * Supports intensifiers, SOV trailing negators within a 3-token window (e.g., `መልካም ዜና የለም`),
 * TTL decay on forward negation/intensifiers, and conjugated negative verbs (e.g., `አልተደሰትኩም`).
 *
 * @experimental Lexicon-based; accuracy has not yet been benchmarked on a large annotated corpus.
 */
export function analyzeSentiment(text: string, pack: LanguagePack): SentimentResult {
  if (!text) {
    return {
      label: "neutral",
      score: 0,
      rawScore: 0,
      confidence: 0,
      matched: { positive: [], negative: [], negators: [] },
    };
  }

  const cache = getCachedSentiment(pack);
  const normalized = normalize(text, pack);
  const tokens = wordTokenize(normalized, pack);

  let rawScore = 0;
  let pendingIntensifier = 1;
  let intensifierTtl = 0;
  let negateNext = false;
  let negateNextTtl = 0;
  const consumedNegators = new Set<number>();

  const positive: string[] = [];
  const negative: string[] = [];
  const negators: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];

    if (cache.negatorSet.has(tok)) {
      negators.push(tok);
      if (!consumedNegators.has(i)) {
        negateNext = true;
        negateNextTtl = 2;
      }
      continue;
    }

    const mult = cache.intensifiers.get(tok);
    if (mult !== undefined) {
      pendingIntensifier = mult;
      intensifierTtl = 2;
      continue;
    }

    const hit = lookupTokenPolarity(tok, cache, pack);
    if (hit !== null) {
      let hasTrailingNegator = false;
      const maxLookahead = Math.min(tokens.length - 1, i + 3);
      for (let j = i + 1; j <= maxLookahead; j++) {
        const ahead = tokens[j];
        if (cache.negatorSet.has(ahead)) {
          hasTrailingNegator = true;
          consumedNegators.add(j);
          break;
        }
        if (
          cache.intensifiers.has(ahead) ||
          lookupTokenPolarity(ahead, cache, pack) !== null
        ) {
          break;
        }
      }
      const isNegated = negateNext || hasTrailingNegator;

      const contribution = hit.delta * pendingIntensifier * (isNegated ? -1 : 1);
      rawScore += contribution;

      if (hit.negatedByPrefix) {
        negators.push(tok);
      }
      if (contribution >= 0) {
        positive.push(tok);
      } else {
        negative.push(tok);
      }

      pendingIntensifier = 1;
      intensifierTtl = 0;
      negateNext = false;
      negateNextTtl = 0;
    } else {
      if (negateNext) {
        negateNextTtl -= 1;
        if (negateNextTtl <= 0) {
          negateNext = false;
        }
      }
      if (intensifierTtl > 0) {
        intensifierTtl -= 1;
        if (intensifierTtl <= 0) {
          pendingIntensifier = 1;
        }
      }
    }
  }

  const score = Math.tanh(rawScore / 2);
  let label: SentimentLabel = "neutral";
  if (score > cache.neutralThreshold) {
    label = "positive";
  } else if (score < -cache.neutralThreshold) {
    label = "negative";
  }

  return {
    label,
    score: Number(score.toFixed(4)),
    rawScore: Number(rawScore.toFixed(4)),
    confidence: Number(Math.min(1, Math.abs(score)).toFixed(4)),
    matched: { positive, negative, negators },
  };
}

export default analyzeSentiment;
