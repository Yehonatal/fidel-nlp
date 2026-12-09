// Types

export type { DocIndexData, QueryIndexData } from "./indexer.js";
export { indexDocuments, indexQuery, indexTerms } from "./indexer.js";
export { lexAnalyze } from "./lexical_analyzer.js";

// Individual functions (secondary API, for tree-shaking)
export { normalize } from "./normalizer.js";
export { convertNumbers, ethiopicToArabicNumber } from "./number_converter.js";
// Pipeline (primary API)
export { Pipeline } from "./pipeline.js";
export { sentenceTokenize } from "./sentence_tokenizer.js";
export { analyzeSentiment } from "./sentiment.js";
export { stem } from "./stemmer.js";
export { removeStopwords } from "./stopword_remover.js";
export type { DocWeightedTerms, QueryWeightedTerms } from "./term_weighter.js";
export { weigh_terms, weighTerms } from "./term_weighter.js";
export { felig_transliterate, sera_transliterate } from "./transliterator.js";
export type {
  LanguagePack,
  LanguagePackMeta,
  NERConfig,
  NormalizationConfig,
  NormalizeOptions,
  NumbersConfig,
  ProcessOptions,
  ProcessResult,
  SentimentConfig,
  SentimentLabel,
  SentimentResult,
  StemMode,
  StemmerConfig,
  StemOptions,
  StopwordAffixesConfig,
  TokenizationConfig,
  TransliterateOptions,
  TransliterationConfig,
  TransliterationSchemeConfig,
  UnmappedBehavior,
} from "./types.js";
export { wordTokenize } from "./word_tokenizer.js";
