import re
import math
from .lang_am import get_amharic_pack

# Try to load the native extension
try:
    from .fidel_tools_core_native import (
        PyLexicalAnalyzer,
        PyNormalizer,
        PySentenceTokenizer,
        PyStemmer,
        PyTransliterator,
    )
    _HAS_NATIVE = True
except ImportError:
    PyNormalizer = None
    PyTransliterator = None
    PySentenceTokenizer = None
    PyLexicalAnalyzer = None
    PyStemmer = None
    _HAS_NATIVE = False

# Global caches for pack-derived lookups
_REVERSE_MAP_CACHE = {}
_STOPWORD_REGEX_CACHE = {}
_AFFIX_CACHE = {}
_EXCEPTION_KEYS_CACHE = {}
_WORD_TOKENIZER_CACHE = {}
_NUMBER_CONVERTER_CACHE = {}
_SENTENCE_DOT_PLACEHOLDER = "\uE000"
_DEFAULT_ETHIOPIC_RANGES = ("1200-137F", "1380-139F", "2D80-2DDF", "AB00-AB2F")
_DEFAULT_STOPWORD_PREFIXES = ("የ", "በ", "ከ", "ለ", "ስለ", "የሚ", "የማ")
_DEFAULT_STOPWORD_SUFFIXES = ("ም", "ን")

def _format_py_cp(cp: int) -> str:
    return f"\\u{cp:04x}" if cp <= 0xFFFF else f"\\U{cp:08x}"

def _get_script_char_class(pack: dict) -> str:
    ranges = (pack.get("meta") or {}).get("unicode_ranges") or _DEFAULT_ETHIOPIC_RANGES
    parts = []
    for item in ranges:
        if not isinstance(item, str) or not item:
            continue
        segs = item.split("-", 1)
        try:
            start = int(segs[0].strip(), 16)
            end = int((segs[1] if len(segs) > 1 else segs[0]).strip(), 16)
        except ValueError:
            continue
        if 0 <= start <= end <= 0x10FFFF:
            parts.append(_format_py_cp(start) if start == end else f"{_format_py_cp(start)}-{_format_py_cp(end)}")
    return "".join(parts) if parts else r"\u1200-\u137f"
_DEFAULT_ETHIOPIC_NUMERALS = {
    "፩": 1, "፪": 2, "፫": 3, "፬": 4, "፭": 5, "፮": 6, "፯": 7, "፰": 8, "፱": 9,
    "፲": 10, "፳": 20, "፴": 30, "፵": 40, "፶": 50, "፷": 60, "፸": 70, "፹": 80, "፺": 90,
    "፻": 100, "፼": 10000,
}

def get_reverse_lookup(lookup_map: dict, char_map: dict | None = None) -> tuple[dict, int]:
    cache_key = (id(lookup_map), id(char_map) if char_map is not None else 0)
    if cache_key not in _REVERSE_MAP_CACHE:
        reverse = {}
        max_key_len = 1
        # First pass: prefer canonical keys not mapped away by char_map
        for k, v in lookup_map.items():
            if not v:
                continue
            if char_map and k in char_map:
                continue
            if v not in reverse:
                reverse[v] = k
                if len(v) > max_key_len:
                    max_key_len = len(v)
        # Second pass: fill remaining values
        for k, v in lookup_map.items():
            if not v:
                continue
            if v not in reverse:
                reverse[v] = k
                if len(v) > max_key_len:
                    max_key_len = len(v)
        _REVERSE_MAP_CACHE[cache_key] = (reverse, max_key_len)
    return _REVERSE_MAP_CACHE[cache_key]

def get_reverse_map(lookup_map: dict) -> dict:
    reverse, _ = get_reverse_lookup(lookup_map)
    return reverse

def is_preserved_char(char: str) -> bool:
    return (
        char.isspace()
        or ("0" <= char <= "9")
        or char in ("።", "፣", "፤", "፦", "፡", "?", ".", ",", "!", ":", ";")
    )

def is_punctuation_or_space(char: str) -> bool:
    return is_preserved_char(char)

# Individual processing functions
def normalize(text: str, pack: dict) -> str:
    """
    Normalizes Amharic text by applying character mapping,
    labialized sequence normalization, and gemination collapse.
    """
    if not text:
        return ""

    norm_config = pack.get("normalization")
    if not norm_config:
        return text

    char_map = norm_config.get("char_map") or {}
    labialized_map = norm_config.get("labialized_map") or {}

    if char_map or labialized_map:
        chars = list(text)
        for i, char in enumerate(chars):
            if char in char_map:
                char = char_map[char]
            if char in labialized_map:
                char = labialized_map[char]
            chars[i] = char
        text = "".join(chars)

    threshold = norm_config.get("gemination_threshold")
    if threshold is not None and threshold > 0:
        pattern = re.compile(r"([^\s])\1{" + str(threshold) + r",}")
        text = pattern.sub(lambda m: m.group(1) * threshold, text)

    return text

def sentence_tokenize(text: str, pack: dict) -> list:
    """
    Tokenizes Amharic text into sentences using configured sentence boundaries.
    Preserves dots inside decimal numbers and known abbreviations.
    """
    if not text:
        return []

    boundaries = (pack.get("tokenization") or {}).get("sentence_boundaries")
    if boundaries is None:
        boundaries = ["።", "?", "!", "."]

    if not boundaries:
        return [text]

    prepared = text
    protects_dot = "." in boundaries
    if protects_dot:
        pack_id = id(pack)
        if pack_id not in _EXCEPTION_KEYS_CACHE:
            exceptions = (pack.get("tokenization") or {}).get("exceptions") or {}
            _EXCEPTION_KEYS_CACHE[pack_id] = sorted(
                (k for k in exceptions.keys() if "." in k),
                key=len,
                reverse=True,
            )
        for abbr in _EXCEPTION_KEYS_CACHE[pack_id]:
            if abbr in prepared:
                prepared = prepared.replace(abbr, abbr.replace(".", _SENTENCE_DOT_PLACEHOLDER))
        script_cls = _get_script_char_class(pack)
        prepared = re.sub(
            rf"(^|\s)([{script_cls}](?:\.[{script_cls}])+\.?)(?=\s|[።?!]|$)",
            lambda m: m.group(1) + m.group(2).replace(".", _SENTENCE_DOT_PLACEHOLDER),
            prepared,
        )
        prepared = re.sub(r"(\d)\.(\d)", rf"\1{_SENTENCE_DOT_PLACEHOLDER}\2", prepared)

    escaped = "".join(re.escape(b) for b in boundaries)
    parts = re.split(rf"[{escaped}]+", prepared)

    result = []
    for s in parts:
        restored = s.replace(_SENTENCE_DOT_PLACEHOLDER, ".") if protects_dot else s
        s_trimmed = restored.strip()
        if s_trimmed:
            result.append(s_trimmed)
    return result

def sentenceTokenize(text: str, pack: dict) -> list:
    return sentence_tokenize(text, pack)

def word_tokenize(text: str, pack: dict) -> list:
    """
    Tokenizes Ethiopic/Amharic text into words, preserving abbreviations,
    initialisms, and decimal numbers while splitting on spaces, hulet neteb, and punctuation.
    """
    if not text:
        return []

    pack_id = id(pack)
    if pack_id not in _WORD_TOKENIZER_CACHE:
        tok_cfg = pack.get("tokenization") or {}
        exceptions = tok_cfg.get("exceptions") or {}
        sorted_keys = sorted((k for k in exceptions.keys() if k), key=len, reverse=True)
        boundaries = tok_cfg.get("sentence_boundaries")
        if boundaries is None:
            boundaries = ["።", "?", "!", "."]
        punctuation = tok_cfg.get("punctuation")
        if punctuation is None:
            punctuation = ["፣", "፤", "፥", "፦", ",", "(", ")", "\"", "'", ";", ":"]
        split_on_spaces = tok_cfg.get("split_on_spaces", True)

        delims = {"፡", *boundaries, *punctuation}
        escaped = "".join(re.escape(d) for d in delims if d)
        space_cls = r"\s" if split_on_spaces else ""
        split_regex = re.compile(rf"[{space_cls}{escaped}]+")
        _WORD_TOKENIZER_CACHE[pack_id] = (sorted_keys, split_regex, "." in delims)

    sorted_keys, split_regex, protects_dot = _WORD_TOKENIZER_CACHE[pack_id]
    placeholders = []
    prepared = text

    def stash(val: str) -> str:
        idx = len(placeholders)
        placeholders.append(val)
        return f"\uE100{idx}\uE101"

    for abbr in sorted_keys:
        if abbr in prepared:
            prepared = prepared.replace(abbr, stash(abbr))

    if protects_dot:
        script_cls = _get_script_char_class(pack)
        prepared = re.sub(
            rf"(^|\s)([{script_cls}](?:\.[{script_cls}])+\.?)(?=\s|[።?!]|$)",
            lambda m: m.group(1) + stash(m.group(2)),
            prepared,
        )
        prepared = re.sub(r"\d+\.\d+", lambda m: stash(m.group(0)), prepared)

    tokens = []
    for part in split_regex.split(prepared):
        restored = re.sub(
            r"\uE100(\d+)\uE101",
            lambda m: placeholders[int(m.group(1))] if int(m.group(1)) < len(placeholders) else "",
            part,
        ).strip()
        if restored:
            tokens.append(restored)
    return tokens

def wordTokenize(text: str, pack: dict) -> list:
    return word_tokenize(text, pack)

def _get_number_converter(pack: dict | None):
    if pack is None:
        chars = "".join(re.escape(k) for k in _DEFAULT_ETHIOPIC_NUMERALS)
        return _DEFAULT_ETHIOPIC_NUMERALS, re.compile(rf"[{chars}]+")
    pack_id = id(pack)
    if pack_id not in _NUMBER_CONVERTER_CACHE:
        num_map = dict(_DEFAULT_ETHIOPIC_NUMERALS)
        configured = (pack.get("numbers") or {}).get("ethiopic_to_arabic") or {}
        for k, v in configured.items():
            try:
                parsed = int(v)
                if parsed > 0:
                    num_map[k] = parsed
            except (TypeError, ValueError):
                pass
        chars = "".join(re.escape(k) for k in num_map)
        _NUMBER_CONVERTER_CACHE[pack_id] = (num_map, re.compile(rf"[{chars}]+"))
    return _NUMBER_CONVERTER_CACHE[pack_id]

def ethiopic_to_arabic_number(token: str, pack: dict | None = None) -> int | None:
    """
    Parses a pure Ethiopic numeral sequence (e.g. '፲፱፻፹፯') into an Arabic integer.
    """
    if not token:
        return None
    num_map, _ = _get_number_converter(pack)
    total = 0
    section = 0
    current = 0
    for ch in token:
        val = num_map.get(ch)
        if val is None:
            return None
        if val == 10000:
            mult = section + current
            total += (1 if mult == 0 else mult) * 10000
            section = 0
            current = 0
        elif val == 100:
            section += (1 if current == 0 else current) * 100
            current = 0
        else:
            current += val
    return total + section + current

def convert_numbers(text: str, pack: dict) -> str:
    """
    Converts all Ethiopic numeral sequences within text to Arabic decimal numbers.
    """
    if not text:
        return ""
    _, pattern = _get_number_converter(pack)
    def _repl(m):
        val = ethiopic_to_arabic_number(m.group(0), pack)
        return str(val) if val is not None else m.group(0)
    return pattern.sub(_repl, text)

def convertNumbers(text: str, pack: dict) -> str:
    return convert_numbers(text, pack)

def _transliterate_to_latin(word: str, lookup_map: dict) -> str:
    parts = []
    for letter in word:
        if letter in lookup_map:
            parts.append(lookup_map[letter])
        elif is_preserved_char(letter):
            parts.append(letter)
    return "".join(parts)

def _transliterate_from_latin(word: str, lookup_map: dict, char_map: dict | None = None) -> str:
    reverse_table, max_key_len = get_reverse_lookup(lookup_map, char_map)
    parts = []
    i = 0
    n = len(word)
    while i < n:
        ch = word[i]
        if is_preserved_char(ch):
            parts.append(ch)
            i += 1
            continue
        matched = False
        max_len = min(max_key_len, n - i)
        for length in range(max_len, 0, -1):
            found = reverse_table.get(word[i : i + length])
            if found is not None:
                parts.append(found)
                i += length
                matched = True
                break
        if not matched:
            i += 1
    return "".join(parts)

def sera_transliterate(word: str, lang: str, pack: dict) -> str:
    """
    Transliterates Amharic to/from English using the SERA scheme.
    """
    if not word:
        return ""
    sera_map = pack["transliteration"]["sera"]["map"]
    if lang == "am":
        return _transliterate_to_latin(word, sera_map)
    char_map = (pack.get("normalization") or {}).get("char_map")
    return _transliterate_from_latin(word, sera_map, char_map)

def seraTransliterate(word: str, lang: str, pack: dict) -> str:
    return sera_transliterate(word, lang, pack)

def felig_transliterate(word: str, lang: str, pack: dict) -> str:
    """
    Transliterates Amharic to/from English using the Felig scheme.
    """
    if not word:
        return ""
    felig_map = pack["transliteration"]["felig"]["map"]
    if lang == "am":
        return _transliterate_to_latin(word, felig_map)
    char_map = (pack.get("normalization") or {}).get("char_map")
    return _transliterate_from_latin(word, felig_map, char_map)

def feligTransliterate(word: str, lang: str, pack: dict) -> str:
    return felig_transliterate(word, lang, pack)

def _get_affixes(pack: dict):
    pack_id = id(pack)
    if pack_id not in _AFFIX_CACHE:
        stemmer_config = pack.get("stemmer") or {}
        suffix_rewrites = stemmer_config.get("suffix_rewrites")
        if suffix_rewrites is None:
            suffix_rewrites = {"ዎ": "ኦ"}
        extra_cv_suffixes = stemmer_config.get("extra_cv_suffixes")
        if extra_cv_suffixes is None:
            extra_cv_suffixes = ["Wa"]

        sfx_set = set()
        for suffix in stemmer_config.get("suffixes") or []:
            t = felig_transliterate(suffix, "am", pack)
            if t:
                sfx_set.add(t)
            for from_prefix, to_prefix in suffix_rewrites.items():
                if suffix.startswith(from_prefix):
                    alt = to_prefix + suffix[len(from_prefix):]
                    alt_t = felig_transliterate(alt, "am", pack)
                    if alt_t:
                        sfx_set.add(alt_t)
        for extra in extra_cv_suffixes:
            if extra:
                sfx_set.add(extra)

        pfx_set = set()
        for prefix in stemmer_config.get("prefixes") or []:
            t = felig_transliterate(prefix, "am", pack)
            if t:
                pfx_set.add(t)

        protected_set = set(stemmer_config.get("protected_words") or [])
        _AFFIX_CACHE[pack_id] = (
            sorted(pfx_set, key=len, reverse=True),
            sorted(sfx_set, key=len, reverse=True),
            protected_set,
        )
    return _AFFIX_CACHE[pack_id]

def _normalize_homophones(word: str, pack: dict) -> str:
    char_map = (pack.get("normalization") or {}).get("char_map") or {}
    if not char_map:
        return word
    return "".join(char_map.get(c, c) for c in word)

def _has_min_stem_length(cv: str, pack: dict) -> bool:
    if not cv:
        return False
    return len(felig_transliterate(cv, "en", pack)) >= 2

def _match_protected_word(candidate: str, protected_set: set, raw_prefixes: list) -> str | None:
    if not protected_set or not candidate:
        return None
    if candidate in protected_set:
        return candidate
    for prefix in raw_prefixes:
        if candidate.startswith(prefix):
            stripped = candidate[len(prefix):]
            if stripped in protected_set:
                return stripped
    return None

def _match_protected_cv(cv: str, protected_set: set, raw_prefixes: list, pack: dict) -> str | None:
    if not protected_set or not cv:
        return None
    direct = felig_transliterate(cv, "en", pack)
    hit = _match_protected_word(direct, protected_set, raw_prefixes)
    if hit:
        return hit
    restored = felig_transliterate(cv + "a", "en", pack)
    return _match_protected_word(restored, protected_set, raw_prefixes)

def stem(word: str, pack: dict) -> str:
    """
    Takes an Amharic word and returns the stem through affix-removal with longest match.
    """
    if not word:
        return ""

    stemmer_config = pack.get("stemmer") or {}
    raw_prefixes = stemmer_config.get("prefixes") or []
    pfx_arr, sfx_arr, protected_set = _get_affixes(pack)
    norm_word = _normalize_homophones(word, pack)

    hit = _match_protected_word(word, protected_set, raw_prefixes)
    if hit:
        return hit
    if norm_word != word:
        hit = _match_protected_word(norm_word, protected_set, raw_prefixes)
        if hit:
            return hit

    cv_string = felig_transliterate(norm_word, "am", pack)

    # Remove suffixes (guarding minimum stem length)
    for sfx in sfx_arr:
        if cv_string.endswith(sfx):
            candidate = cv_string[: len(cv_string) - len(sfx)]
            if _has_min_stem_length(candidate, pack):
                cv_string = candidate
                break

    hit = _match_protected_cv(cv_string, protected_set, raw_prefixes, pack)
    if hit:
        return hit

    # Remove prefixes (guarding minimum stem length)
    for pfx in pfx_arr:
        if cv_string.startswith(pfx):
            candidate = cv_string[len(pfx):]
            if _has_min_stem_length(candidate, pack):
                cv_string = candidate
                break

    hit = _match_protected_cv(cv_string, protected_set, raw_prefixes, pack)
    if hit:
        return hit

    # Remove infixes
    if len(cv_string) >= 4 and re.search(r".+([^aeiou])[aeiou]\1[aeiou].?", cv_string, re.I):
        cv_string = re.sub(r"\S\S[^aeiou][aeiou]", cv_string[0:2], cv_string, count=1, flags=re.I)
    elif len(cv_string) >= 3 and re.search(r"^(.+)a\1$", cv_string, re.I):
        cv_string = re.sub(r"a.+", "", cv_string, count=1, flags=re.I)

    return felig_transliterate(cv_string, "en", pack)

def remove_stopwords(corpus: str, pack: dict) -> str:
    """
    Removes common stopwords from the input corpus.
    """
    if not corpus:
        return ""

    pack_id = id(pack)
    if pack_id not in _STOPWORD_REGEX_CACHE:
        stopwords = sorted(
            {w for w in (pack.get("stopwords") or []) if w},
            key=len,
            reverse=True,
        )
        if not stopwords:
            _STOPWORD_REGEX_CACHE[pack_id] = None
        else:
            affixes = pack.get("stopword_affixes") or {}
            prefixes = sorted(
                (p for p in (affixes.get("prefixes") if affixes.get("prefixes") is not None else _DEFAULT_STOPWORD_PREFIXES) if p),
                key=len,
                reverse=True,
            )
            suffixes = sorted(
                (s for s in (affixes.get("suffixes") if affixes.get("suffixes") is not None else _DEFAULT_STOPWORD_SUFFIXES) if s),
                key=len,
                reverse=True,
            )
            script_cls = _get_script_char_class(pack)
            alternation = "|".join(re.escape(w) for w in stopwords)
            pfx_grp = f"({'|'.join(re.escape(p) for p in prefixes)})?" if prefixes else "()"
            sfx_grp = f"({'|'.join(re.escape(s) for s in suffixes)})?" if suffixes else "()"
            _STOPWORD_REGEX_CACHE[pack_id] = re.compile(
                rf"(^|[^{script_cls}]){pfx_grp}(?:{alternation}){sfx_grp}(?=[^{script_cls}]|$)"
            )

    pattern = _STOPWORD_REGEX_CACHE[pack_id]
    if pattern is None:
        return corpus

    def replace_func(m):
        p1 = m.group(1) or ""
        p2 = m.group(2) or ""
        p3 = m.group(3) or ""
        return f"{p1}{p2}{p3}"

    return pattern.sub(replace_func, corpus)

def removeStopwords(corpus: str, pack: dict) -> str:
    return remove_stopwords(corpus, pack)

def lex_analyze(corpus: str, pack: dict) -> str:
    """
    Preprocesses the corpus by expanding exceptions/abbreviations, and removing punctuation and numbers.
    """
    if not corpus:
        return ""

    tokenization = pack.get("tokenization") or {}
    exceptions = tokenization.get("exceptions") or {}
    if exceptions:
        for key in sorted(exceptions.keys(), key=len, reverse=True):
            if key in corpus:
                corpus = corpus.replace(key, " ".join(exceptions[key]))

    corpus = re.sub(r"[.\?\"',/#!$%\^&\*;:፡፣፤።፦፨{}=\-_`~()]", " ", corpus)
    corpus = re.sub(r"[.፩፪፫፬፭፮፯፰፱፲፳፴፵፶፷፸፹፺፻፼0-9]", " ", corpus)
    corpus = re.sub(r"\s{2,}", " ", corpus)

    return corpus

def lexAnalyze(corpus: str, pack: dict) -> str:
    return lex_analyze(corpus, pack)

def index_documents(docs: list, pack: dict) -> dict:
    """
    Indexes an array of documents, tracking term frequencies and word counts.
    """
    index_data = {
        "corpus_size": len(docs),
        "corpus_word_count": {},
        "words": {}
    }

    postings = {}
    for doc in docs:
        doc_id = doc["id"]
        content = doc["content"]
        index_data["corpus_word_count"][doc_id] = len(content.split())

        normalized = normalize(content, pack)
        unstemmed = remove_stopwords(lex_analyze(normalized, pack), pack).split()
        stemmed = [stem(w, pack) for w in unstemmed]
        result = [w for w in stemmed if w and len(w) > 1]

        for word in result:
            doc_freqs = postings.setdefault(word, {})
            doc_freqs[doc_id] = doc_freqs.get(doc_id, 0) + 1

    for word, doc_freqs in postings.items():
        index_data["words"][word] = [{doc_id: count} for doc_id, count in doc_freqs.items()]

    return index_data

def indexDocuments(docs: list, pack: dict) -> dict:
    return index_documents(docs, pack)

def index_query(query: str, pack: dict) -> dict:
    """
    Preprocesses and indexes a single query string.
    """
    index_data = {
        "corpus_size": 1,
        "corpus_word_count": len(query.split()),
        "words": {}
    }

    normalized = normalize(query, pack)
    unstemmed = remove_stopwords(lex_analyze(normalized, pack), pack).split()
    stemmed = [stem(w, pack) for w in unstemmed]
    result = [w for w in stemmed if w and len(w) > 1]

    for word in result:
        index_data["words"][word] = index_data["words"].get(word, 0) + 1

    return index_data

def indexQuery(query: str, pack: dict) -> dict:
    return index_query(query, pack)

def weigh_terms(index: dict, type_of_index: str) -> dict:
    """
    Calculates TF-IDF weights for the given index.
    """
    weighted_terms = {}

    if type_of_index == "doc":
        corpus_size = index.get("corpus_size", 0)
        if not corpus_size or corpus_size <= 0:
            return weighted_terms
        corpus_word_count = index.get("corpus_word_count", {})
        words = index.get("words", {})

        for word, doc_list in words.items():
            if not doc_list:
                continue
            idf = math.log2(corpus_size / len(doc_list))

            entries = []
            for path_obj in doc_list:
                file = list(path_obj.keys())[0]
                freq = list(path_obj.values())[0]

                word_count = corpus_word_count.get(file, 0)
                tf = (freq / word_count) if word_count > 0 else 0.0
                entries.append({file: idf * tf})
            weighted_terms[word] = entries

    elif type_of_index == "query":
        corpus_word_count = index.get("corpus_word_count", 0)
        words = index.get("words", {})

        for word, freq in words.items():
            tf = (freq / corpus_word_count) if corpus_word_count > 0 else 0.0
            weighted_terms[word] = 1.0 * tf

    return weighted_terms

def weighTerms(index: dict, type_of_index: str) -> dict:
    return weigh_terms(index, type_of_index)


# Symmetrical Pipeline Class API
class Pipeline:
    def __init__(self, pack: dict):
        self.pack = pack
        self.wasm_normalizer = None
        self._native_felig = None
        self._native_sera = None
        self._native_sentence_tokenizer = None
        self._native_lexical_analyzer = None
        self._native_stemmer = None

        if not _HAS_NATIVE:
            return

        norm_cfg = pack.get("normalization") or {}
        char_map = norm_cfg.get("char_map") or {}

        if pack.get("normalization") and PyNormalizer is not None:
            try:
                self.wasm_normalizer = PyNormalizer(
                    char_map,
                    norm_cfg.get("labialized_map") or {},
                    norm_cfg.get("gemination_threshold"),
                )
            except Exception:
                self.wasm_normalizer = None

        trans_cfg = pack.get("transliteration") or {}
        if PyTransliterator is not None:
            try:
                felig_map = (trans_cfg.get("felig") or {}).get("map")
                if felig_map:
                    self._native_felig = PyTransliterator(felig_map, char_map or None)
                sera_map = (trans_cfg.get("sera") or {}).get("map")
                if sera_map:
                    self._native_sera = PyTransliterator(sera_map, char_map or None)
            except Exception:
                self._native_felig = None
                self._native_sera = None

        tok_cfg = pack.get("tokenization") or {}
        unicode_ranges = (pack.get("meta") or {}).get("unicode_ranges")
        if PySentenceTokenizer is not None:
            try:
                boundaries = tok_cfg.get("sentence_boundaries")
                if boundaries is None:
                    boundaries = ["።", "?", "!", "."]
                exception_keys = list((tok_cfg.get("exceptions") or {}).keys())
                self._native_sentence_tokenizer = PySentenceTokenizer(
                    boundaries, exception_keys, unicode_ranges
                )
            except Exception:
                self._native_sentence_tokenizer = None

        if PyLexicalAnalyzer is not None:
            try:
                self._native_lexical_analyzer = PyLexicalAnalyzer(tok_cfg.get("exceptions") or {})
            except Exception:
                self._native_lexical_analyzer = None

        stem_cfg = pack.get("stemmer") or {}
        felig_map = (trans_cfg.get("felig") or {}).get("map")
        if stem_cfg and felig_map and PyStemmer is not None:
            try:
                self._native_stemmer = PyStemmer(
                    stem_cfg.get("prefixes") or [],
                    stem_cfg.get("suffixes") or [],
                    stem_cfg.get("protected_words") or [],
                    felig_map,
                    char_map or None,
                    stem_cfg.get("suffix_rewrites"),
                    stem_cfg.get("extra_cv_suffixes"),
                )
            except Exception:
                self._native_stemmer = None

    @property
    def is_native_enabled(self) -> bool:
        return _HAS_NATIVE and self.wasm_normalizer is not None

    @property
    def isNativeEnabled(self) -> bool:
        return self.is_native_enabled

    @property
    def stopwords(self) -> list:
        return self.pack.get("stopwords") or []

    # JS/CamelCase API
    def normalize(self, text: str) -> str:
        if not text:
            return ""
        if self.wasm_normalizer:
            try:
                return self.wasm_normalizer.normalize(text)
            except Exception:
                pass
        return normalize(text, self.pack)

    def normalizeBatch(self, texts: list[str]) -> list[str]:
        if not texts:
            return []
        if self.wasm_normalizer:
            try:
                return self.wasm_normalizer.normalize_batch(texts)
            except Exception:
                pass
        return [normalize(t, self.pack) for t in texts]

    def sentenceTokenize(self, text: str) -> list:
        if not text:
            return []
        if self._native_sentence_tokenizer:
            try:
                return self._native_sentence_tokenizer.tokenize(text)
            except Exception:
                pass
        return sentence_tokenize(text, self.pack)

    def wordTokenize(self, text: str) -> list:
        return word_tokenize(text, self.pack)

    def convertNumbers(self, text: str) -> str:
        return convert_numbers(text, self.pack)

    def stem(self, word: str) -> str:
        if not word:
            return ""
        if self._native_stemmer:
            try:
                return self._native_stemmer.stem(word)
            except Exception:
                pass
        return stem(word, self.pack)

    def removeStopwords(self, corpus: str) -> str:
        return remove_stopwords(corpus, self.pack)

    def lexAnalyze(self, corpus: str) -> str:
        if not corpus:
            return ""
        if self._native_lexical_analyzer:
            try:
                return self._native_lexical_analyzer.analyze(corpus)
            except Exception:
                pass
        return lex_analyze(corpus, self.pack)

    def feligTransliterate(self, word: str, lang: str) -> str:
        if not word:
            return ""
        if self._native_felig:
            try:
                return self._native_felig.to_latin(word) if lang == "am" else self._native_felig.from_latin(word)
            except Exception:
                pass
        return felig_transliterate(word, lang, self.pack)

    def seraTransliterate(self, word: str, lang: str) -> str:
        if not word:
            return ""
        if self._native_sera:
            try:
                return self._native_sera.to_latin(word) if lang == "am" else self._native_sera.from_latin(word)
            except Exception:
                pass
        return sera_transliterate(word, lang, self.pack)

    def process(
        self,
        text: str,
        *,
        normalize: bool = True,
        convert_numbers: bool = False,
        remove_stopwords: bool = True,
        stem_words: bool = True,
    ) -> dict:
        if not text:
            return {
                "original": "",
                "normalized": "",
                "tokens": [],
                "filtered_tokens": [],
                "stems": [],
            }
        working = self.normalize(text) if normalize else text
        if convert_numbers:
            working = self.convertNumbers(working)
        tokens = self.wordTokenize(working)
        filtered_text = self.removeStopwords(working) if remove_stopwords else working
        filtered_tokens = self.wordTokenize(filtered_text)
        stems = [self.stem(t) for t in filtered_tokens] if stem_words else list(filtered_tokens)
        return {
            "original": text,
            "normalized": working,
            "tokens": tokens,
            "filtered_tokens": filtered_tokens,
            "stems": stems,
        }

    def indexDocuments(self, docs: list) -> dict:
        return index_documents(docs, self.pack)

    def indexQuery(self, query: str) -> dict:
        return index_query(query, self.pack)

    def weighTerms(self, index: dict, type_of_index: str) -> dict:
        return weigh_terms(index, type_of_index)

    # Pythonic/SnakeCase API
    def normalize_batch(self, texts: list[str]) -> list[str]:
        return self.normalizeBatch(texts)

    def sentence_tokenize(self, text: str) -> list:
        return self.sentenceTokenize(text)

    def word_tokenize(self, text: str) -> list:
        return self.wordTokenize(text)

    def convert_numbers(self, text: str) -> str:
        return self.convertNumbers(text)

    def remove_stopwords(self, corpus: str) -> str:
        return self.removeStopwords(corpus)

    def lex_analyze(self, corpus: str) -> str:
        return self.lexAnalyze(corpus)

    def felig_transliterate(self, word: str, lang: str) -> str:
        return self.feligTransliterate(word, lang)

    def sera_transliterate(self, word: str, lang: str) -> str:
        return self.seraTransliterate(word, lang)

    def index_documents(self, docs: list) -> dict:
        return self.indexDocuments(docs)

    def index_query(self, query: str) -> dict:
        return self.indexQuery(query)

    def weigh_terms(self, index: dict, type_of_index: str) -> dict:
        return self.weighTerms(index, type_of_index)
