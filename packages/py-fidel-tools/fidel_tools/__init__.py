import re
import math
from .lang_am import get_amharic_pack

# Try to load the native extension
try:
    from .fidel_tools_core_native import PyNormalizer
    _HAS_NATIVE = True
except ImportError:
    _HAS_NATIVE = False

# Global caches for pack-derived lookups
_REVERSE_MAP_CACHE = {}
_STOPWORD_REGEX_CACHE = {}
_AFFIX_CACHE = {}
_EXCEPTION_KEYS_CACHE = {}
_SENTENCE_DOT_PLACEHOLDER = "\uE000"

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
        
    # Apply char_map and labialized_map in a single pass over characters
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
        
    # Collapse gemination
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
        prepared = re.sub(
            r"(^|\s)([\u1200-\u137F](?:\.[\u1200-\u137F])+\.?)(?=\s|[።?!]|$)",
            lambda m: m.group(1) + m.group(2).replace(".", _SENTENCE_DOT_PLACEHOLDER),
            prepared,
        )
        prepared = re.sub(r"(\d)\.(\d)", rf"\1{_SENTENCE_DOT_PLACEHOLDER}\2", prepared)

    # Escape boundaries for regex character class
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
        sfx_set = set()
        for suffix in stemmer_config.get("suffixes") or []:
            t = felig_transliterate(suffix, "am", pack)
            if t:
                sfx_set.add(t)
            if suffix.startswith("ዎ"):
                alt = "ኦ" + suffix[1:]
                alt_t = felig_transliterate(alt, "am", pack)
                if alt_t:
                    sfx_set.add(alt_t)
        sfx_set.add("Wa")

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

def stem(word: str, pack: dict) -> str:
    """
    Takes an Amharic word and returns the stem through affix-removal with longest match.
    """
    if not word:
        return ""

    stemmer_config = pack.get("stemmer") or {}
    pfx_arr, sfx_arr, protected_set = _get_affixes(pack)
    norm_word = _normalize_homophones(word, pack)

    if protected_set:
        if word in protected_set:
            return word
        if norm_word in protected_set:
            return norm_word
        for prefix in stemmer_config.get("prefixes") or []:
            if word.startswith(prefix):
                stripped = word[len(prefix):]
                if stripped in protected_set:
                    return stripped

    cv_string = felig_transliterate(norm_word, "am", pack)

    # Remove suffixes (guarding minimum stem length)
    for sfx in sfx_arr:
        if cv_string.endswith(sfx):
            candidate = cv_string[: len(cv_string) - len(sfx)]
            if _has_min_stem_length(candidate, pack):
                cv_string = candidate
                break

    if protected_set:
        after_suffix = felig_transliterate(cv_string, "en", pack)
        if after_suffix in protected_set:
            return after_suffix
        for prefix in stemmer_config.get("prefixes") or []:
            if after_suffix.startswith(prefix):
                stripped = after_suffix[len(prefix):]
                if stripped in protected_set:
                    return stripped

    # Remove prefixes (guarding minimum stem length)
    for pfx in pfx_arr:
        if cv_string.startswith(pfx):
            candidate = cv_string[len(pfx):]
            if _has_min_stem_length(candidate, pack):
                cv_string = candidate
                break

    if protected_set:
        after_prefix = felig_transliterate(cv_string, "en", pack)
        if after_prefix in protected_set:
            return after_prefix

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
            alternation = "|".join(re.escape(w) for w in stopwords)
            _STOPWORD_REGEX_CACHE[pack_id] = re.compile(
                rf"(^|[^\u1200-\u137F])(የ|በ|ከ|ለ|ስለ|የሚ|የማ)?(?:{alternation})(ም|ን)?(?=[^\u1200-\u137F]|$)"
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

    # Replace punctuation (including Ethiopic punctuation)
    corpus = re.sub(r"[.\?\"',/#!$%\^&\*;:፡፣፤።፦፨{}=\-_`~()]", " ", corpus)
    # Replace numbers
    corpus = re.sub(r"[.፩፪፫፬፭፮፯፰፱፲፳፴፵፶፷፸፹፺፻፼0-9]", " ", corpus)
    # Collapse multiple spaces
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

    for doc in docs:
        doc_id = doc["id"]
        content = doc["content"]
        index_data["corpus_word_count"][doc_id] = len(content.split())

        # Preprocess
        unstemmed = remove_stopwords(lex_analyze(content, pack), pack).split()
        stemmed = [stem(w, pack) for w in unstemmed]
        result = [w for w in stemmed if w and len(w) > 1]

        # Index
        for word in result:
            if word in index_data["words"]:
                word_flag = 0
                for path_obj in index_data["words"][word]:
                    if doc_id in path_obj:
                        path_obj[doc_id] += 1
                        word_flag = 1
                        break
                if word_flag == 0:
                    index_data["words"][word].append({doc_id: 1})
            else:
                index_data["words"][word] = [{doc_id: 1}]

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

    # Preprocess
    unstemmed = remove_stopwords(lex_analyze(query, pack), pack).split()
    stemmed = [stem(w, pack) for w in unstemmed]
    result = [w for w in stemmed if w and len(w) > 1]

    # Index
    for word in result:
        if word in index_data["words"]:
            index_data["words"][word] += 1
        else:
            index_data["words"][word] = 1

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
        corpus_word_count = index.get("corpus_word_count", {})
        words = index.get("words", {})

        for word, doc_list in words.items():
            if doc_list:
                idf = math.log2(corpus_size / len(doc_list))
            else:
                idf = 0.0

            for path_obj in doc_list:
                file = list(path_obj.keys())[0]
                freq = list(path_obj.values())[0]

                word_count = corpus_word_count.get(file, 0)
                tf = (freq / word_count) if word_count > 0 else 0.0
                tf_idf = idf * tf

                if word in weighted_terms:
                    weighted_terms[word].append({file: tf_idf})
                else:
                    weighted_terms[word] = [{file: tf_idf}]

    elif type_of_index == "query":
        corpus_word_count = index.get("corpus_word_count", 0)
        words = index.get("words", {})

        for word, freq in words.items():
            tf = (freq / corpus_word_count) if corpus_word_count > 0 else 0.0
            tf_idf = 1.0 * tf
            weighted_terms[word] = tf_idf

    return weighted_terms

def weighTerms(index: dict, type_of_index: str) -> dict:
    return weigh_terms(index, type_of_index)


# Symmetrical Pipeline Class API
class Pipeline:
    def __init__(self, pack: dict):
        self.pack = pack
        self.wasm_normalizer = None
        if _HAS_NATIVE and pack.get("normalization"):
            try:
                norm_config = pack["normalization"]
                self.wasm_normalizer = PyNormalizer(
                    norm_config.get("char_map") or {},
                    norm_config.get("labialized_map") or {},
                    norm_config.get("gemination_threshold")
                )
            except Exception:
                self.wasm_normalizer = None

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

    def sentenceTokenize(self, text: str) -> list:
        return sentence_tokenize(text, self.pack)

    def stem(self, word: str) -> str:
        return stem(word, self.pack)

    def removeStopwords(self, corpus: str) -> str:
        return remove_stopwords(corpus, self.pack)

    def lexAnalyze(self, corpus: str) -> str:
        return lex_analyze(corpus, self.pack)

    def feligTransliterate(self, word: str, lang: str) -> str:
        return felig_transliterate(word, lang, self.pack)

    def seraTransliterate(self, word: str, lang: str) -> str:
        return sera_transliterate(word, lang, self.pack)

    def indexDocuments(self, docs: list) -> dict:
        return index_documents(docs, self.pack)

    def indexQuery(self, query: str) -> dict:
        return index_query(query, self.pack)

    def weighTerms(self, index: dict, type_of_index: str) -> dict:
        return weigh_terms(index, type_of_index)

    # Pythonic/SnakeCase API
    def sentence_tokenize(self, text: str) -> list:
        return self.sentenceTokenize(text)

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
