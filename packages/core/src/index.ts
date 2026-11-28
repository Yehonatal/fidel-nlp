// Types

export { indexDocuments, indexQuery, indexTerms } from "./indexer.js";
export { lexAnalyze } from "./lexical_analyzer.js";

// Individual functions (secondary API, for tree-shaking)
export { normalize } from "./normalizer.js";
// Pipeline (primary API)
export { Pipeline } from "./pipeline.js";
export { sentenceTokenize } from "./sentence_tokenizer.js";
export { stem } from "./stemmer.js";
export { removeStopwords } from "./stopword_remover.js";
export { weigh_terms, weighTerms } from "./term_weighter.js";
export { felig_transliterate, sera_transliterate } from "./transliterator.js";
export type {
  LanguagePack,
  LanguagePackMeta,
  StemmerConfig,
  TransliterationConfig,
} from "./types.js";
