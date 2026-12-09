/* tslint:disable */
/* eslint-disable */

export class WasmLexicalAnalyzer {
    free(): void;
    [Symbol.dispose](): void;
    analyze(corpus: string): string;
    constructor(exceptions_val: any);
}

export class WasmNormalizer {
    free(): void;
    [Symbol.dispose](): void;
    constructor(char_map_val: any, labialized_map_val: any, gemination_threshold_val: any, expand_labialized_val: any, gemination_collapse_to_val: any);
    normalize(text: string): string;
    normalize_batch(texts_val: any): any;
    normalize_with_options(text: string, expand_labialized?: boolean | null): string;
}

export class WasmSentenceTokenizer {
    free(): void;
    [Symbol.dispose](): void;
    constructor(sentence_boundaries_val: any, exception_keys_val: any, unicode_ranges_val: any);
    tokenize(text: string): any;
}

export class WasmStemmer {
    free(): void;
    [Symbol.dispose](): void;
    constructor(prefixes_val: any, suffixes_val: any, protected_words_val: any, felig_map_val: any, char_map_val: any, suffix_rewrites_val: any, extra_cv_suffixes_val: any, lexicon_val: any, min_single_affix_stem_length_val: any);
    stem(word: string): string;
    stem_with_mode(word: string, mode: string, min_single_affix_stem_length?: number | null): string;
}

export class WasmTransliterator {
    free(): void;
    [Symbol.dispose](): void;
    from_latin(text: string): string;
    from_latin_with_mode(text: string, mode: string): string;
    constructor(lookup_map_val: any, char_map_val: any);
    to_latin(text: string): string;
    to_latin_with_mode(text: string, mode: string): string;
}

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_wasmlexicalanalyzer_free: (a: number, b: number) => void;
    readonly __wbg_wasmnormalizer_free: (a: number, b: number) => void;
    readonly __wbg_wasmsentencetokenizer_free: (a: number, b: number) => void;
    readonly __wbg_wasmstemmer_free: (a: number, b: number) => void;
    readonly __wbg_wasmtransliterator_free: (a: number, b: number) => void;
    readonly wasmlexicalanalyzer_analyze: (a: number, b: number, c: number) => [number, number];
    readonly wasmlexicalanalyzer_new: (a: any) => [number, number, number];
    readonly wasmnormalizer_new: (a: any, b: any, c: any, d: any, e: any) => [number, number, number];
    readonly wasmnormalizer_normalize: (a: number, b: number, c: number) => [number, number];
    readonly wasmnormalizer_normalize_batch: (a: number, b: any) => [number, number, number];
    readonly wasmnormalizer_normalize_with_options: (a: number, b: number, c: number, d: number) => [number, number];
    readonly wasmsentencetokenizer_new: (a: any, b: any, c: any) => [number, number, number];
    readonly wasmsentencetokenizer_tokenize: (a: number, b: number, c: number) => [number, number, number];
    readonly wasmstemmer_new: (a: any, b: any, c: any, d: any, e: any, f: any, g: any, h: any, i: any) => [number, number, number];
    readonly wasmstemmer_stem: (a: number, b: number, c: number) => [number, number];
    readonly wasmstemmer_stem_with_mode: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number];
    readonly wasmtransliterator_from_latin: (a: number, b: number, c: number) => [number, number];
    readonly wasmtransliterator_from_latin_with_mode: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly wasmtransliterator_new: (a: any, b: any) => [number, number, number];
    readonly wasmtransliterator_to_latin: (a: number, b: number, c: number) => [number, number];
    readonly wasmtransliterator_to_latin_with_mode: (a: number, b: number, c: number, d: number, e: number) => [number, number, number, number];
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_exn_store: (a: number) => void;
    readonly __externref_table_alloc: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
