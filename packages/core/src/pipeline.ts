import * as coreNativeModule from "@fidel-tools/core-native";
import type { DocIndexData, QueryIndexData } from "./indexer.js";
import { indexDocuments, indexQuery } from "./indexer.js";
import { lexAnalyze } from "./lexical_analyzer.js";
import { normalize } from "./normalizer.js";
import { convertNumbers, ethiopicToArabicNumber } from "./number_converter.js";
import { sentenceTokenize } from "./sentence_tokenizer.js";
import { analyzeSentiment } from "./sentiment.js";
import { stem } from "./stemmer.js";
import { removeStopwords } from "./stopword_remover.js";
import { weighTerms } from "./term_weighter.js";
import { felig_transliterate, sera_transliterate } from "./transliterator.js";
import type {
  LanguagePack,
  NormalizeOptions,
  ProcessOptions,
  ProcessResult,
  SentimentResult,
  StemOptions,
  TransliterateOptions,
} from "./types.js";
import { wordTokenize } from "./word_tokenizer.js";

type CoreNativeModule = {
  initCoreNative?: () => void;
  initNormalizer?: () => void;
  WasmNormalizer?: new (
    charMap: Record<string, string>,
    labializedMap: Record<string, string>,
    geminationThreshold: number | undefined,
    expandLabialized?: boolean,
    geminationCollapseTo?: number,
  ) => {
    normalize(text: string): string;
    normalize_with_options?(text: string, expandLabialized?: boolean): string;
    normalize_batch(texts: string[]): string[];
    free?(): void;
  };
  WasmTransliterator?: new (
    lookupMap: Record<string, string>,
    charMap: Record<string, string> | undefined,
  ) => {
    to_latin(text: string): string;
    from_latin(text: string): string;
    to_latin_with_mode?(text: string, mode: string): string;
    from_latin_with_mode?(text: string, mode: string): string;
    free?(): void;
  };
  WasmSentenceTokenizer?: new (
    boundaries: string[],
    exceptionKeys: string[],
    unicodeRanges?: string[],
  ) => {
    tokenize(text: string): string[];
    free?(): void;
  };
  WasmLexicalAnalyzer?: new (
    exceptions: Record<string, string[]>,
  ) => {
    analyze(corpus: string): string;
    free?(): void;
  };
  WasmStemmer?: new (
    prefixes: string[],
    suffixes: string[],
    protectedWords: string[],
    feligMap: Record<string, string>,
    charMap: Record<string, string> | undefined,
    suffixRewrites?: Record<string, string>,
    extraCvSuffixes?: string[],
    lexicon?: string[],
    minSingleAffixStemLength?: number,
  ) => {
    stem(word: string): string;
    stem_with_mode?(word: string, mode: string, minSingleLen?: number): string;
    free?(): void;
  };
};

const coreNative = coreNativeModule as unknown as CoreNativeModule;
let wasmSupported = false;

try {
  if (coreNative && typeof coreNative.initCoreNative === "function") {
    coreNative.initCoreNative();
    wasmSupported = true;
  } else if (coreNative && typeof coreNative.initNormalizer === "function") {
    coreNative.initNormalizer();
    wasmSupported = true;
  }
} catch {
  // Silently fallback to JS implementation
}

export class Pipeline {
  private wasmNormalizer: InstanceType<NonNullable<CoreNativeModule["WasmNormalizer"]>> | null =
    null;
  private wasmFeligTransliterator: InstanceType<
    NonNullable<CoreNativeModule["WasmTransliterator"]>
  > | null = null;
  private wasmSeraTransliterator: InstanceType<
    NonNullable<CoreNativeModule["WasmTransliterator"]>
  > | null = null;
  private wasmSentenceTokenizer: InstanceType<
    NonNullable<CoreNativeModule["WasmSentenceTokenizer"]>
  > | null = null;
  private wasmLexicalAnalyzer: InstanceType<
    NonNullable<CoreNativeModule["WasmLexicalAnalyzer"]>
  > | null = null;
  private wasmStemmer: InstanceType<NonNullable<CoreNativeModule["WasmStemmer"]>> | null = null;

  constructor(private pack: LanguagePack) {
    if (!(wasmSupported && coreNative)) {
      return;
    }

    if (pack.normalization && coreNative.WasmNormalizer) {
      try {
        this.wasmNormalizer = new coreNative.WasmNormalizer(
          pack.normalization.char_map || {},
          pack.normalization.labialized_map || {},
          pack.normalization.gemination_threshold,
          pack.normalization.expand_labialized,
          pack.normalization.gemination_collapse_to,
        );
      } catch {
        this.wasmNormalizer = null;
      }
    }

    if (pack.transliteration && coreNative.WasmTransliterator) {
      try {
        if (pack.transliteration.felig?.map) {
          this.wasmFeligTransliterator = new coreNative.WasmTransliterator(
            pack.transliteration.felig.map,
            pack.normalization?.char_map,
          );
        }
        if (pack.transliteration.sera?.map) {
          this.wasmSeraTransliterator = new coreNative.WasmTransliterator(
            pack.transliteration.sera.map,
            pack.normalization?.char_map,
          );
        }
      } catch {
        this.wasmFeligTransliterator = null;
        this.wasmSeraTransliterator = null;
      }
    }

    if (coreNative.WasmSentenceTokenizer) {
      try {
        const boundaries = pack.tokenization?.sentence_boundaries || [
          "።",
          "፧",
          "፨",
          "፡፡",
          "?",
          "!",
          ".",
        ];
        const exceptionKeys = Object.keys(pack.tokenization?.exceptions || {});
        this.wasmSentenceTokenizer = new coreNative.WasmSentenceTokenizer(
          boundaries,
          exceptionKeys,
          pack.meta?.unicode_ranges,
        );
      } catch {
        this.wasmSentenceTokenizer = null;
      }
    }

    if (coreNative.WasmLexicalAnalyzer) {
      try {
        this.wasmLexicalAnalyzer = new coreNative.WasmLexicalAnalyzer(
          pack.tokenization?.exceptions || {},
        );
      } catch {
        this.wasmLexicalAnalyzer = null;
      }
    }

    if (pack.stemmer && pack.transliteration?.felig?.map && coreNative.WasmStemmer) {
      try {
        const mergedLexicon = Array.from(
          new Set([
            ...(pack.stemmer.lexicon || []),
            ...Object.keys(pack.sentiment?.positive_words || {}),
            ...Object.keys(pack.sentiment?.negative_words || {}),
          ]),
        );
        this.wasmStemmer = new coreNative.WasmStemmer(
          pack.stemmer.prefixes || [],
          pack.stemmer.suffixes || [],
          pack.stemmer.protected_words || [],
          pack.transliteration.felig.map,
          pack.normalization?.char_map,
          pack.stemmer.suffix_rewrites,
          pack.stemmer.extra_cv_suffixes,
          mergedLexicon,
          pack.stemmer.min_single_affix_stem_length,
        );
      } catch {
        this.wasmStemmer = null;
      }
    }
  }

  get isNativeEnabled(): boolean {
    return (
      wasmSupported &&
      Boolean(
        this.wasmNormalizer ||
          this.wasmFeligTransliterator ||
          this.wasmSeraTransliterator ||
          this.wasmSentenceTokenizer ||
          this.wasmLexicalAnalyzer ||
          this.wasmStemmer,
      )
    );
  }

  dispose(): void {
    this.wasmNormalizer?.free?.();
    this.wasmNormalizer = null;
    this.wasmFeligTransliterator?.free?.();
    this.wasmFeligTransliterator = null;
    this.wasmSeraTransliterator?.free?.();
    this.wasmSeraTransliterator = null;
    this.wasmSentenceTokenizer?.free?.();
    this.wasmSentenceTokenizer = null;
    this.wasmLexicalAnalyzer?.free?.();
    this.wasmLexicalAnalyzer = null;
    this.wasmStemmer?.free?.();
    this.wasmStemmer = null;
  }

  get stopwords(): string[] {
    return this.pack.stopwords || [];
  }

  normalize(text: string, options?: NormalizeOptions): string {
    if (!text) return "";
    if (this.wasmNormalizer) {
      try {
        if (
          options?.expandLabialized !== undefined &&
          typeof this.wasmNormalizer.normalize_with_options === "function"
        ) {
          return this.wasmNormalizer.normalize_with_options(text, options.expandLabialized);
        }
        if (options?.expandLabialized === undefined) {
          return this.wasmNormalizer.normalize(text);
        }
      } catch {
        // fallback
      }
    }
    return normalize(text, this.pack, options);
  }

  normalizeBatch(texts: string[]): string[] {
    if (!texts || texts.length === 0) return [];
    if (this.wasmNormalizer) {
      try {
        return this.wasmNormalizer.normalize_batch(texts);
      } catch {
        // fallback
      }
    }
    return texts.map((t) => normalize(t, this.pack));
  }

  sentenceTokenize(text: string): string[] {
    if (!text) return [];
    if (this.wasmSentenceTokenizer) {
      try {
        return this.wasmSentenceTokenizer.tokenize(text);
      } catch {
        // fallback
      }
    }
    return sentenceTokenize(text, this.pack);
  }

  wordTokenize(text: string): string[] {
    if (!text) return [];
    return wordTokenize(text, this.pack);
  }

  convertNumbers(text: string): string {
    if (!text) return "";
    return convertNumbers(text, this.pack);
  }

  ethiopicToArabicNumber(input: string): number | null {
    if (!input) return null;
    return ethiopicToArabicNumber(input, this.pack);
  }

  analyzeSentiment(text: string): SentimentResult {
    return analyzeSentiment(text, this.pack);
  }

  stem(word: string, options?: StemOptions): string {
    if (!word) return "";
    if (this.wasmStemmer) {
      try {
        if (
          (options?.mode !== undefined || options?.minSingleAffixStemLength !== undefined) &&
          typeof this.wasmStemmer.stem_with_mode === "function"
        ) {
          return this.wasmStemmer.stem_with_mode(
            word,
            options?.mode ?? "light",
            options?.minSingleAffixStemLength,
          );
        }
        if (
          options === undefined ||
          (options.mode === undefined && options.minSingleAffixStemLength === undefined)
        ) {
          return this.wasmStemmer.stem(word);
        }
      } catch {
        // fallback
      }
    }
    return stem(word, this.pack, options);
  }

  removeStopwords(corpus: string): string {
    if (!corpus) return "";
    return removeStopwords(corpus, this.pack);
  }

  lexAnalyze(corpus: string): string {
    if (!corpus) return "";
    if (this.wasmLexicalAnalyzer) {
      try {
        return this.wasmLexicalAnalyzer.analyze(corpus);
      } catch {
        // fallback
      }
    }
    return lexAnalyze(corpus, this.pack);
  }

  feligTransliterate(word: string, lang: "am" | "en", options?: TransliterateOptions): string {
    if (!word) return "";
    const mode = options?.onUnmapped ?? "passthrough";
    if (this.wasmFeligTransliterator) {
      if (
        mode !== "passthrough" &&
        typeof this.wasmFeligTransliterator.to_latin_with_mode === "function"
      ) {
        return lang === "am"
          ? this.wasmFeligTransliterator.to_latin_with_mode(word, mode)
          : this.wasmFeligTransliterator.from_latin_with_mode!(word, mode);
      }
      if (mode === "passthrough") {
        try {
          return lang === "am"
            ? this.wasmFeligTransliterator.to_latin(word)
            : this.wasmFeligTransliterator.from_latin(word);
        } catch {
          // fallback
        }
      }
    }
    return felig_transliterate(word, lang, this.pack, options);
  }

  // Deprecated: Not used across our toolset (kept for backwards compatibility)
  seraTransliterate(word: string, lang: "am" | "en", options?: TransliterateOptions): string {
    if (!word) return "";
    const mode = options?.onUnmapped ?? "passthrough";
    if (this.wasmSeraTransliterator) {
      if (
        mode !== "passthrough" &&
        typeof this.wasmSeraTransliterator.to_latin_with_mode === "function"
      ) {
        return lang === "am"
          ? this.wasmSeraTransliterator.to_latin_with_mode(word, mode)
          : this.wasmSeraTransliterator.from_latin_with_mode!(word, mode);
      }
      if (mode === "passthrough") {
        try {
          return lang === "am"
            ? this.wasmSeraTransliterator.to_latin(word)
            : this.wasmSeraTransliterator.from_latin(word);
        } catch {
          // fallback
        }
      }
    }
    return sera_transliterate(word, lang, this.pack, options);
  }

  process(text: string, options: ProcessOptions = {}): ProcessResult {
    const {
      normalize: doNormalize = true,
      convertNumbers: doConvertNumbers = false,
      removeStopwords: doRemoveStopwords = true,
      stem: doStem = true,
    } = options;

    if (!text) {
      return {
        original: "",
        normalized: "",
        tokens: [],
        filteredTokens: [],
        stems: [],
      };
    }

    let working = doNormalize ? this.normalize(text) : text;
    if (doConvertNumbers) {
      working = this.convertNumbers(working);
    }

    const tokens = this.wordTokenize(working);
    const filteredText = doRemoveStopwords ? this.removeStopwords(working) : working;
    const filteredTokens = this.wordTokenize(filteredText);
    const stems = doStem ? filteredTokens.map((tok) => this.stem(tok)) : [...filteredTokens];

    return {
      original: text,
      normalized: working,
      tokens,
      filteredTokens,
      stems,
    };
  }

  indexDocuments(docs: Array<{ id: string; content: string }>): DocIndexData {
    if (!docs || docs.length === 0) {
      return { corpus_size: 0, corpus_word_count: {}, words: {} };
    }
    return indexDocuments(docs, this.pack);
  }

  indexQuery(query: string): QueryIndexData {
    return indexQuery(query || "", this.pack);
  }

  weighTerms(index: DocIndexData | QueryIndexData, type: "doc" | "query") {
    if (!index) return null;
    return weighTerms(index, type);
  }
}
