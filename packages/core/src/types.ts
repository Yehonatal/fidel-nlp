export interface LanguagePackMeta {
  code: string;
  name: string;
  native_name?: string;
  script: string;
  unicode_ranges?: string[];
  version?: string;
  authors?: string[];
}

export interface NormalizationConfig {
  char_map: Record<string, string>;
  labialized_map: Record<string, string>;
  expand_labialized?: boolean;
  gemination_threshold: number;
  gemination_collapse_to?: number;
}

export interface NormalizeOptions {
  expandLabialized?: boolean;
}

export interface TokenizationConfig {
  split_on_spaces: boolean;
  sentence_boundaries: string[];
  punctuation: string[];
  exceptions: Record<string, string[]>;
}

export interface StopwordAffixesConfig {
  prefixes?: string[];
  suffixes?: string[];
}

export interface StemmerConfig {
  prefixes: string[];
  suffixes: string[];
  protected_words: string[];
  lexicon?: string[];
  min_single_affix_stem_length?: number;
  suffix_rewrites?: Record<string, string>;
  extra_cv_suffixes?: string[];
}

export type StemMode = "light" | "aggressive";

export interface StemOptions {
  mode?: StemMode;
  minSingleAffixStemLength?: number;
}

export interface TransliterationSchemeConfig {
  scheme: string;
  map: Record<string, string>;
}

export interface TransliterationConfig {
  sera: TransliterationSchemeConfig;
  felig: TransliterationSchemeConfig;
}

export interface NumbersConfig {
  ethiopic_to_arabic: Record<string, string>;
}

export interface SentimentConfig {
  model: string;
  lexicon: string;
  positive_words?: Record<string, number>;
  negative_words?: Record<string, number>;
  negators?: string[];
  negation_prefixes?: string[];
  intensifiers?: Record<string, number>;
  neutral_threshold?: number;
}

export type SentimentLabel = "positive" | "negative" | "neutral";

export interface SentimentResult {
  label: SentimentLabel;
  score: number;
  rawScore: number;
  confidence: number;
  matched: {
    positive: string[];
    negative: string[];
    negators: string[];
  };
}

// TODO: Implement Named Entity Recognition (NER) in core engine. Currently defined for future LanguagePack schema completeness.
export interface NERConfig {
  model: string;
  name_lists: string[];
}

export interface LanguagePack {
  meta: LanguagePackMeta;
  normalization?: NormalizationConfig;
  tokenization?: TokenizationConfig;
  stopwords: string[];
  stopword_affixes?: StopwordAffixesConfig;
  stemmer: StemmerConfig;
  transliteration: TransliterationConfig;
  numbers?: NumbersConfig;
  sentiment?: SentimentConfig;
  ner?: NERConfig;
}

export type UnmappedBehavior = "passthrough" | "strip" | "error";

export interface TransliterateOptions {
  onUnmapped?: UnmappedBehavior;
}

export interface ProcessOptions {
  normalize?: boolean;
  convertNumbers?: boolean;
  removeStopwords?: boolean;
  stem?: boolean;
}

export interface ProcessResult {
  original: string;
  normalized: string;
  tokens: string[];
  filteredTokens: string[];
  stems: string[];
}
