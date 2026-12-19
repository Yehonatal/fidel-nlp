from __future__ import annotations

from collections import OrderedDict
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

_MAX_CACHE_ENTRIES = 32


class _IdentityLRUCache:
    """Bounded cache keyed by object identity with a live-reference check to prevent id() reuse bugs."""

    def __init__(self, max_entries: int = _MAX_CACHE_ENTRIES):
        self._max_entries = max_entries
        self._store: OrderedDict = OrderedDict()

    def get(self, key, obj_refs):
        entry = self._store.get(key)
        if entry is None:
            return False, None
        saved_refs, value = entry
        if len(saved_refs) != len(obj_refs) or any(a is not b for a, b in zip(saved_refs, obj_refs)):
            return False, None
        self._store.move_to_end(key)
        return True, value

    def set(self, key, obj_refs, value):
        self._store[key] = (obj_refs, value)
        self._store.move_to_end(key)
        while len(self._store) > self._max_entries:
            self._store.popitem(last=False)


# Global bounded identity-checked caches for pack-derived lookups
_REVERSE_MAP_CACHE = _IdentityLRUCache()
_STOPWORD_REGEX_CACHE = _IdentityLRUCache()
_AFFIX_CACHE = _IdentityLRUCache()
_EXCEPTION_KEYS_CACHE = _IdentityLRUCache()
_WORD_TOKENIZER_CACHE = _IdentityLRUCache()
_NUMBER_CONVERTER_CACHE = _IdentityLRUCache()
_SENTIMENT_CACHE = _IdentityLRUCache()
_SENTENCE_DOT_PLACEHOLDER = "\uE000"
_DEFAULT_ETHIOPIC_RANGES = ("1200-137F", "1380-139F", "2D80-2DDF", "AB00-AB2F")
_ETHIOPIC_PUNCT_NUM_START = 0x1360
_ETHIOPIC_PUNCT_NUM_END = 0x137F
_DEFAULT_STOPWORD_PREFIXES = ("የ", "በ", "ከ", "ለ", "ስለ", "የሚ", "የማ")
_DEFAULT_STOPWORD_SUFFIXES = ("ም", "ን")

def _format_py_cp(cp: int) -> str:
    return f"\\u{cp:04x}" if cp <= 0xFFFF else f"\\U{cp:08x}"

def _parse_unicode_ranges(pack: dict) -> list[tuple[int, int]]:
    ranges = (pack.get("meta") or {}).get("unicode_ranges") or _DEFAULT_ETHIOPIC_RANGES
    parsed = []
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
            parsed.append((start, end))
    return parsed if parsed else [(0x1200, 0x137F)]

def _format_unicode_ranges(parsed: list[tuple[int, int]]) -> str:
    return "".join(
        _format_py_cp(start) if start == end else f"{_format_py_cp(start)}-{_format_py_cp(end)}"
        for start, end in parsed
    )

def _get_script_char_class(pack: dict) -> str:
    return _format_unicode_ranges(_parse_unicode_ranges(pack))

def _get_word_char_class(pack: dict) -> str:
    filtered = []
    for start, end in _parse_unicode_ranges(pack):
        if end < _ETHIOPIC_PUNCT_NUM_START or start > _ETHIOPIC_PUNCT_NUM_END:
            filtered.append((start, end))
            continue
        if start < _ETHIOPIC_PUNCT_NUM_START:
            filtered.append((start, _ETHIOPIC_PUNCT_NUM_START - 1))
        if end > _ETHIOPIC_PUNCT_NUM_END:
            filtered.append((_ETHIOPIC_PUNCT_NUM_END + 1, end))
    return _format_unicode_ranges(filtered) if filtered else r"\u1200-\u135f"
_DEFAULT_ETHIOPIC_NUMERALS = {
    "፩": 1, "፪": 2, "፫": 3, "፬": 4, "፭": 5, "፮": 6, "፯": 7, "፰": 8, "፱": 9,
    "፲": 10, "፳": 20, "፴": 30, "፵": 40, "፶": 50, "፷": 60, "፸": 70, "፹": 80, "፺": 90,
    "፻": 100, "፼": 10000,
}

def get_reverse_lookup(lookup_map: dict, char_map: dict | None = None) -> tuple[dict, int]:
    cache_key = (id(lookup_map), id(char_map) if char_map is not None else 0)
    refs = (lookup_map, char_map)
    hit, cached = _REVERSE_MAP_CACHE.get(cache_key, refs)
    if hit:
        return cached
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
    result = (reverse, max_key_len)
    _REVERSE_MAP_CACHE.set(cache_key, refs, result)
    return result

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
def normalize(text: str, pack: dict, expand_labialized: bool | None = None) -> str:
    """
    Normalizes Amharic text by applying character mapping,
    optional labialized sequence expansion (opt-in), and gemination collapse.
    """
    if not text:
        return ""

    norm_config = pack.get("normalization")
    if not norm_config:
        return text

    char_map = norm_config.get("char_map") or {}
    labialized_map = norm_config.get("labialized_map") or {}
    do_expand = norm_config.get("expand_labialized", False) if expand_labialized is None else expand_labialized
    apply_labialized = bool(do_expand and labialized_map)

    if char_map or apply_labialized:
        chars = list(text)
        for i, char in enumerate(chars):
            if char in char_map:
                char = char_map[char]
            if apply_labialized and char in labialized_map:
                char = labialized_map[char]
            chars[i] = char
        text = "".join(chars)

    threshold = norm_config.get("gemination_threshold")
    collapse_to = norm_config.get("gemination_collapse_to")
    if threshold is not None and threshold > 0:
        if collapse_to is not None and collapse_to > 0:
            pattern = re.compile(r"([^\s])\1{" + str(threshold - 1) + r",}")
            text = pattern.sub(lambda m: m.group(1) * collapse_to, text)
        else:
            pattern = re.compile(r"([^\s])\1{" + str(threshold) + r",}")
            text = pattern.sub(lambda m: m.group(1) * threshold, text)

    return text

def _is_token_letter(ch: str) -> bool:
    cp = ord(ch)
    if 0x1200 <= cp <= 0x135F or 0x1380 <= cp <= 0x139F or 0x2D80 <= cp <= 0x2DDF or 0xAB00 <= cp <= 0xAB2F:
        return True
    return ch.isascii() and ch.isalnum()


def _replace_at_token_boundaries(text: str, key: str, make_repl) -> str:
    if not key or key not in text:
        return text
    has_sep = "/" in key or "." in key
    out = []
    pos = 0
    n = len(text)
    klen = len(key)
    while pos < n:
        idx = text.find(key, pos)
        if idx == -1:
            out.append(text[pos:])
            break
        prev_ok = (
            idx == 0
            or not _is_token_letter(text[idx - 1])
            or (
                has_sep
                and text[idx - 1] in ("የ", "በ", "ከ", "ለ")
                and (idx - 1 == 0 or not _is_token_letter(text[idx - 2]))
            )
        )
        end_idx = idx + klen
        next_ok = end_idx >= n or not _is_token_letter(text[end_idx])
        if prev_ok and next_ok:
            out.append(text[pos:idx])
            out.append(make_repl(key) if callable(make_repl) else make_repl)
            pos = end_idx
        else:
            out.append(text[pos : idx + 1])
            pos = idx + 1
    return "".join(out)


def sentence_tokenize(text: str, pack: dict) -> list:
    """
    Tokenizes Amharic text into sentences using configured sentence boundaries.
    Preserves dots inside decimal numbers and known abbreviations, and supports
    multi-character boundaries (e.g. `፡፡`) without splitting on single `፡`.
    """
    if not text:
        return []

    boundaries = (pack.get("tokenization") or {}).get("sentence_boundaries")
    if boundaries is None:
        boundaries = ["።", "፧", "፨", "፡፡", "?", "!", "."]
    boundaries = [b for b in boundaries if b]

    if not boundaries:
        return [text]

    prepared = text
    protects_dot = "." in boundaries
    if protects_dot:
        pack_id = id(pack)
        hit, exc_keys = _EXCEPTION_KEYS_CACHE.get(pack_id, (pack,))
        if not hit:
            exceptions = (pack.get("tokenization") or {}).get("exceptions") or {}
            exc_keys = sorted(
                (k for k in exceptions.keys() if "." in k),
                key=len,
                reverse=True,
            )
            _EXCEPTION_KEYS_CACHE.set(pack_id, (pack,), exc_keys)
        for abbr in exc_keys:
            if abbr in prepared:
                prepared = _replace_at_token_boundaries(
                    prepared, abbr, abbr.replace(".", _SENTENCE_DOT_PLACEHOLDER)
                )
        script_cls = _get_script_char_class(pack)
        prepared = re.sub(
            rf"(^|\s)([{script_cls}](?:\.[{script_cls}])+\.?)(?=\s|[።፧፨?!]|$)",
            lambda m: m.group(1) + m.group(2).replace(".", _SENTENCE_DOT_PLACEHOLDER),
            prepared,
        )
        prepared = re.sub(r"(?<=\d)\.(?=\d)", _SENTENCE_DOT_PLACEHOLDER, prepared)

    multi_char = sorted((b for b in boundaries if len(b) > 1), key=len, reverse=True)
    single_char = [b for b in boundaries if len(b) == 1]
    parts_pat = [re.escape(b) for b in multi_char]
    if single_char:
        parts_pat.append(f"[{''.join(re.escape(b) for b in single_char)}]")
    split_pat = "(?:" + "|".join(parts_pat) + ")+"
    parts = re.split(split_pat, prepared)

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
    hit, cached_wt = _WORD_TOKENIZER_CACHE.get(pack_id, (pack,))
    if not hit:
        tok_cfg = pack.get("tokenization") or {}
        exceptions = tok_cfg.get("exceptions") or {}
        sorted_keys = sorted((k for k in exceptions.keys() if k), key=len, reverse=True)
        boundaries = tok_cfg.get("sentence_boundaries")
        if boundaries is None:
            boundaries = ["።", "፧", "፨", "፡፡", "?", "!", "."]
        punctuation = tok_cfg.get("punctuation")
        if punctuation is None:
            punctuation = ["፣", "፤", "፥", "፦", "«", "»", ",", "(", ")", "\"", "'", ";", ":"]
        split_on_spaces = tok_cfg.get("split_on_spaces", True)

        delims = {"፡", *boundaries, *punctuation, "፧", "፨", "«", "»"}
        multi = sorted((d for d in delims if len(d) > 1), key=len, reverse=True)
        single = [d for d in delims if len(d) == 1]
        space_cls = r"\s" if split_on_spaces else ""
        parts_pat = [re.escape(d) for d in multi]
        parts_pat.append(f"[{space_cls}{''.join(re.escape(d) for d in single)}]")
        split_regex = re.compile("(?:" + "|".join(parts_pat) + ")+")
        cached_wt = (sorted_keys, split_regex, "." in delims)
        _WORD_TOKENIZER_CACHE.set(pack_id, (pack,), cached_wt)

    sorted_keys, split_regex, protects_dot = cached_wt
    placeholders = []
    prepared = text

    def stash(val: str) -> str:
        idx = len(placeholders)
        placeholders.append(val)
        return f"\uE100{idx}\uE101"

    for abbr in sorted_keys:
        if abbr in prepared:
            prepared = _replace_at_token_boundaries(prepared, abbr, stash)

    if protects_dot:
        script_cls = _get_script_char_class(pack)
        prepared = re.sub(
            rf"(^|\s)([{script_cls}](?:\.[{script_cls}])+\.?)(?=\s|[።፧፨?!]|$)",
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
    hit, cached_num = _NUMBER_CONVERTER_CACHE.get(pack_id, (pack,))
    if not hit:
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
        cached_num = (num_map, re.compile(rf"[{chars}]+"))
        _NUMBER_CONVERTER_CACHE.set(pack_id, (pack,), cached_num)
    return cached_num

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
            if mult == 0 and total > 0:
                total *= 10000
            else:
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

def _transliterate_to_latin(word: str, lookup_map: dict, on_unmapped: str = "passthrough") -> str:
    if on_unmapped not in ("passthrough", "strip", "error"):
        raise ValueError(f"Invalid on_unmapped mode: {on_unmapped!r}")
    parts = []
    for letter in word:
        if letter in lookup_map:
            parts.append(lookup_map[letter])
        elif is_preserved_char(letter):
            parts.append(letter)
        elif on_unmapped == "passthrough":
            parts.append(letter)
        elif on_unmapped == "error":
            raise ValueError(f"Unmapped character during transliteration: {letter!r}")
    return "".join(parts)

def _transliterate_from_latin(
    word: str, lookup_map: dict, char_map: dict | None = None, on_unmapped: str = "passthrough"
) -> str:
    if on_unmapped not in ("passthrough", "strip", "error"):
        raise ValueError(f"Invalid on_unmapped mode: {on_unmapped!r}")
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
            if on_unmapped == "passthrough":
                parts.append(ch)
            elif on_unmapped == "error":
                raise ValueError(f"Unmapped character during reverse transliteration: {ch!r}")
            i += 1
    return "".join(parts)

def sera_transliterate(word: str, lang: str, pack: dict, on_unmapped: str = "passthrough") -> str:
    """
    Transliterates Amharic to/from English using the SERA scheme.
    """
    if not word:
        return ""
    sera_map = pack["transliteration"]["sera"]["map"]
    if lang == "am":
        return _transliterate_to_latin(word, sera_map, on_unmapped)
    char_map = (pack.get("normalization") or {}).get("char_map")
    return _transliterate_from_latin(word, sera_map, char_map, on_unmapped)

def seraTransliterate(word: str, lang: str, pack: dict, on_unmapped: str = "passthrough") -> str:
    return sera_transliterate(word, lang, pack, on_unmapped)

def felig_transliterate(word: str, lang: str, pack: dict, on_unmapped: str = "passthrough") -> str:
    """
    Transliterates Amharic to/from English using the Felig scheme.
    """
    if not word:
        return ""
    felig_map = pack["transliteration"]["felig"]["map"]
    if lang == "am":
        return _transliterate_to_latin(word, felig_map, on_unmapped)
    char_map = (pack.get("normalization") or {}).get("char_map")
    return _transliterate_from_latin(word, felig_map, char_map, on_unmapped)

def feligTransliterate(word: str, lang: str, pack: dict, on_unmapped: str = "passthrough") -> str:
    return felig_transliterate(word, lang, pack, on_unmapped)

def _normalize_homophones(word: str, pack: dict) -> str:
    char_map = (pack.get("normalization") or {}).get("char_map") or {}
    if not char_map:
        return word
    return "".join(char_map.get(c, c) for c in word)


def _get_affixes(pack: dict):
    pack_id = id(pack)
    hit, cached_affix = _AFFIX_CACHE.get(pack_id, (pack,))
    if hit:
        return cached_affix
    stemmer_config = pack.get("stemmer") or {}
    suffix_rewrites = stemmer_config.get("suffix_rewrites")
    if suffix_rewrites is None:
        suffix_rewrites = {"ዎ": "ኦ"}
    extra_cv_suffixes = stemmer_config.get("extra_cv_suffixes")
    if extra_cv_suffixes is None:
        extra_cv_suffixes = ["tWa", "tuWa", "Wa"]

    sfx_map: dict[str, tuple[str, int, str]] = {}

    def add_sfx(cv: str, raw_len: int, raw: str):
        if not cv:
            return
        existing = sfx_map.get(cv)
        if existing is None or raw_len > existing[1]:
            sfx_map[cv] = (cv, raw_len, raw)

    for suffix in stemmer_config.get("suffixes") or []:
        raw_len = len(suffix)
        norm_sfx = _normalize_homophones(suffix, pack)
        t = felig_transliterate(norm_sfx, "am", pack)
        add_sfx(t, raw_len, norm_sfx)
        for from_prefix, to_prefix in suffix_rewrites.items():
            if suffix.startswith(from_prefix):
                alt = _normalize_homophones(to_prefix + suffix[len(from_prefix) :], pack)
                alt_t = felig_transliterate(alt, "am", pack)
                add_sfx(alt_t, raw_len, alt)
    for extra in extra_cv_suffixes:
        if extra:
            add_sfx(extra, 1 if extra == "Wa" else 2, extra)

    pfx_map: dict[str, tuple[str, int, str]] = {}
    for prefix in stemmer_config.get("prefixes") or []:
        raw_len = len(prefix)
        norm_pfx = _normalize_homophones(prefix, pack)
        t = felig_transliterate(norm_pfx, "am", pack)
        if t and t not in pfx_map:
            pfx_map[t] = (t, raw_len, norm_pfx)

    protected_set = {
        _normalize_homophones(w, pack)
        for w in (stemmer_config.get("protected_words") or [])
        if w
    }
    lexicon_set = set(protected_set)
    for w in stemmer_config.get("lexicon") or []:
        if w:
            lexicon_set.add(_normalize_homophones(w, pack))
    sentiment_cfg = pack.get("sentiment") or {}
    for w in (sentiment_cfg.get("positive_words") or {}).keys():
        if w:
            lexicon_set.add(_normalize_homophones(w, pack))
    for w in (sentiment_cfg.get("negative_words") or {}).keys():
        if w:
            lexicon_set.add(_normalize_homophones(w, pack))

    default_min_single = stemmer_config.get("min_single_affix_stem_length", 3)
    pfx_arr = sorted(pfx_map.values(), key=lambda x: (-len(x[0]), x[0]))
    sfx_arr = sorted(sfx_map.values(), key=lambda x: (-len(x[0]), x[0]))
    cached_affix = (pfx_arr, sfx_arr, protected_set, lexicon_set, default_min_single)
    _AFFIX_CACHE.set(pack_id, (pack,), cached_affix)
    return cached_affix


def _match_protected_word(
    candidate: str, protected_set: set, raw_prefixes: list, pack: dict
) -> str | None:
    if not protected_set or not candidate:
        return None
    norm_cand = _normalize_homophones(candidate, pack)
    if norm_cand in protected_set:
        return norm_cand
    for prefix in raw_prefixes:
        norm_pfx = _normalize_homophones(prefix, pack)
        if norm_cand.startswith(norm_pfx):
            stripped = norm_cand[len(norm_pfx) :]
            if stripped in protected_set:
                return stripped
    return None


def _match_protected_cv(
    cv: str, protected_set: set, raw_prefixes: list, pack: dict
) -> str | None:
    if not protected_set or not cv:
        return None
    direct = felig_transliterate(cv, "en", pack)
    hit = _match_protected_word(direct, protected_set, raw_prefixes, pack)
    if hit:
        return hit
    restored = felig_transliterate(cv + "a", "en", pack)
    return _match_protected_word(restored, protected_set, raw_prefixes, pack)


def _can_strip_affix(
    candidate_cv: str,
    raw_len: int,
    raw_affix: str,
    is_light: bool,
    min_single_len: int,
    lexicon_set: set,
    pack: dict,
) -> bool:
    if not candidate_cv:
        return False
    am = felig_transliterate(candidate_cv, "en", pack)
    length = len(am)
    if not is_light:
        return length >= 2
    if raw_len == 1 or raw_affix in ("እን", "አት"):
        if length >= min_single_len:
            return True
        if length >= 2:
            if am in lexicon_set:
                return True
            if felig_transliterate(candidate_cv + "a", "en", pack) in lexicon_set:
                return True
        return False
    return length >= 2


def _try_restore_elided_a(
    candidate_cv: str,
    stripped_cv: str,
    lexicon_set: set,
    protected_set: set,
    pack: dict,
) -> str:
    if not stripped_cv.startswith("a"):
        return candidate_cv
    direct = felig_transliterate(candidate_cv, "en", pack)
    if direct in lexicon_set or direct in protected_set:
        return candidate_cv
    restored_cv = candidate_cv + "a"
    restored = felig_transliterate(restored_cv, "en", pack)
    if restored in lexicon_set or restored in protected_set:
        return restored_cv
    return candidate_cv


def stem(
    word: str,
    pack: dict,
    mode: str = "light",
    min_single_affix_stem_length: int | None = None,
) -> str:
    """
    Takes an Amharic word and returns the stem through affix-removal with longest match.
    """
    if not word:
        return ""

    is_light = mode != "aggressive"
    stemmer_config = pack.get("stemmer") or {}
    raw_prefixes = stemmer_config.get("prefixes") or []
    pfx_arr, sfx_arr, protected_set, lexicon_set, default_min_single = _get_affixes(pack)
    min_single_len = (
        default_min_single
        if min_single_affix_stem_length is None
        else min_single_affix_stem_length
    )
    norm_word = _normalize_homophones(word, pack)

    hit = _match_protected_word(word, protected_set, raw_prefixes, pack)
    if hit:
        return hit
    if norm_word != word:
        hit = _match_protected_word(norm_word, protected_set, raw_prefixes, pack)
        if hit:
            return hit

    if is_light and norm_word in lexicon_set:
        return norm_word

    cv_string = felig_transliterate(norm_word, "am", pack)

    # 1. Suffix stripping (up to 2 passes)
    for _ in range(2):
        stripped = False
        for sfx_cv, raw_len, raw_sfx in sfx_arr:
            if cv_string.endswith(sfx_cv):
                candidate = cv_string[: len(cv_string) - len(sfx_cv)]
                if _can_strip_affix(
                    candidate, raw_len, raw_sfx, is_light, min_single_len, lexicon_set, pack
                ):
                    cv_string = _try_restore_elided_a(
                        candidate, sfx_cv, lexicon_set, protected_set, pack
                    )
                    stripped = True
                    break
        if not stripped:
            break
        hit = _match_protected_cv(cv_string, protected_set, raw_prefixes, pack)
        if hit:
            return hit
        if is_light and felig_transliterate(cv_string, "en", pack) in lexicon_set:
            break

    # 2. Prefix stripping (up to 2 passes)
    skip_prefix = is_light and felig_transliterate(cv_string, "en", pack) in lexicon_set
    if is_light and not skip_prefix:
        am_curr = felig_transliterate(cv_string, "en", pack)
        for prep in ("የ", "በ", "ከ", "ለ"):
            if am_curr.startswith(prep):
                stripped_lex = am_curr[len(prep) :]
                if stripped_lex in lexicon_set:
                    return stripped_lex
    if not skip_prefix:
        for p_pass in range(2):
            stripped = False
            for pfx_cv, raw_len, raw_pfx in pfx_arr:
                if p_pass == 1 and raw_pfx in ("የ", "በ", "ከ", "ለ"):
                    continue
                if cv_string.startswith(pfx_cv):
                    candidate = cv_string[len(pfx_cv) :]
                    if (
                        candidate
                        and pfx_cv[-1].lower() not in "aeiou"
                        and candidate[0].lower() in "aeiou"
                        and not felig_transliterate(cv_string, "en", pack).startswith(raw_pfx)
                    ):
                        continue
                    if _can_strip_affix(
                        candidate, raw_len, raw_pfx, is_light, min_single_len, lexicon_set, pack
                    ):
                        cv_string = candidate
                        stripped = True
                        break
            if not stripped:
                break
            hit = _match_protected_cv(cv_string, protected_set, raw_prefixes, pack)
            if hit:
                return hit
            if is_light and felig_transliterate(cv_string, "en", pack) in lexicon_set:
                break

    # 3. Reduplication removal: XaX or frequentative CaCe
    if len(cv_string) >= 3:
        half = len(cv_string) // 2
        if (
            len(cv_string) % 2 == 1
            and half >= 2
            and cv_string[half].lower() == "a"
            and cv_string[:half].lower() == cv_string[half + 1 :].lower()
        ):
            cv_string = cv_string[:half]
        elif len(cv_string) >= 6:
            for i in range(2, len(cv_string) - 3):
                c1, v1, c2, v2 = cv_string[i], cv_string[i + 1], cv_string[i + 2], cv_string[i + 3]
                if c1.lower() not in "aeiou" and v1 == "a" and c2.lower() == c1.lower() and v2 == "e":
                    cand = cv_string[:i] + cv_string[i + 2 :]
                    if len(felig_transliterate(cand, "en", pack)) >= 2:
                        cv_string = cand
                    break

    return felig_transliterate(cv_string, "en", pack)

def remove_stopwords(corpus: str, pack: dict) -> str:
    """
    Removes common function stopwords (including optional affixes) from the input corpus.
    Normalizes stopwords and candidate tokens at match time and removes the entire token.
    """
    if not corpus:
        return ""

    pack_id = id(pack)
    hit, entry = _STOPWORD_REGEX_CACHE.get(pack_id, (pack,))
    if not hit:
        stopwords = sorted(
            {normalize(w, pack) for w in (pack.get("stopwords") or []) if w},
            key=len,
            reverse=True,
        )
        stopwords = [w for w in stopwords if w]
        if not stopwords:
            entry = None
        else:
            affixes = pack.get("stopword_affixes") or {}
            raw_prefixes = affixes.get("prefixes") if affixes.get("prefixes") is not None else _DEFAULT_STOPWORD_PREFIXES
            raw_suffixes = affixes.get("suffixes") if affixes.get("suffixes") is not None else _DEFAULT_STOPWORD_SUFFIXES
            prefixes = sorted(
                {normalize(p, pack) for p in raw_prefixes if p},
                key=len,
                reverse=True,
            )
            suffixes = sorted(
                {normalize(s, pack) for s in raw_suffixes if s},
                key=len,
                reverse=True,
            )
            prefixes = [p for p in prefixes if p]
            suffixes = [s for s in suffixes if s]
            word_cls = _get_word_char_class(pack)
            alternation = "|".join(re.escape(w) for w in stopwords)
            pfx_grp = f"(?:{'|'.join(re.escape(p) for p in prefixes)})?" if prefixes else ""
            sfx_grp = f"(?:{'|'.join(re.escape(s) for s in suffixes)})?" if suffixes else ""
            entry = (
                re.compile(rf"[{word_cls}]+"),
                re.compile(rf"^{pfx_grp}(?:{alternation}){sfx_grp}$"),
            )
        _STOPWORD_REGEX_CACHE.set(pack_id, (pack,), entry)

    if entry is None:
        return corpus

    token_scan, sw_match = entry

    def replace_func(m):
        tok = m.group(0)
        if sw_match.match(normalize(tok, pack)):
            return ""
        return tok

    return token_scan.sub(replace_func, corpus)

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
                corpus = _replace_at_token_boundaries(corpus, key, " ".join(exceptions[key]))

    corpus = re.sub(r"[.\?\"',/#!$%\^&\*;:«»፡፣፤።፥፦፧፨{}=\-_`~()]", " ", corpus)
    corpus = re.sub(r"[.፩፪፫፬፭፮፯፰፱፲፳፴፵፶፷፸፹፺፻፼0-9]", " ", corpus)
    corpus = re.sub(r"\s{2,}", " ", corpus)

    return corpus

def lexAnalyze(corpus: str, pack: dict) -> str:
    return lex_analyze(corpus, pack)

def index_documents(docs: list, pack: dict) -> dict:
    """
    Indexes an array of documents, tracking term frequencies and raw whitespace-split word counts.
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
    if not query:
        return {
            "corpus_size": 0,
            "corpus_word_count": 0,
            "words": {}
        }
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
    Calculates smoothed TF-IDF weights (`ln((N + 1) / (df + 1)) + 1` for IDF;
    `freq / corpus_word_count` using raw whitespace-split token counts for TF).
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
            idf = math.log((corpus_size + 1) / (len(doc_list) + 1)) + 1.0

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

_DEFAULT_CONJUGATED_NEG_PREFIXES = ["አለመ", "አል", "አይ", "አት", "አን"]
_CONJUGATED_NEG_SUFFIXES = ["ኩም", "ሁም", "ችም", "ንም", "ውም", "ም", "ኩ", "ሁ", "ች", "ን", "ው"]
_SKELETON_VOWELS_RE = re.compile(r"[aeiuEoI]")

def _to_consonant_skeleton(word: str, pack: dict) -> str:
    latin = felig_transliterate(word, "am", pack)
    return _SKELETON_VOWELS_RE.sub("", latin)

def _populate_sentiment_maps(
    entries: dict | None, stopword_set: set[str], pack: dict
) -> tuple[dict[str, float], dict[str, float], dict[str, float]]:
    exact: dict[str, float] = {}
    stemmed: dict[str, float] = {}
    skeleton: dict[str, float] = {}
    if not entries:
        return exact, stemmed, skeleton
    for raw_key, weight in entries.items():
        if not raw_key or not isinstance(weight, (int, float)) or not math.isfinite(weight):
            continue
        norm_key = normalize(raw_key, pack)
        if norm_key and norm_key not in exact:
            exact[norm_key] = float(weight)
        stemmed_key = stem(norm_key, pack)
        if (
            stemmed_key
            and len(stemmed_key) >= 2
            and stemmed_key not in stopword_set
            and stemmed_key not in stemmed
        ):
            stemmed[stemmed_key] = float(weight)
        if norm_key and norm_key not in stopword_set:
            skel = _to_consonant_skeleton(norm_key, pack)
            if len(skel) >= 3 and skel not in skeleton:
                skeleton[skel] = float(weight)
    return exact, stemmed, skeleton

def _get_sentiment_cache(pack: dict):
    pack_id = id(pack)
    hit, cached_sent = _SENTIMENT_CACHE.get(pack_id, (pack,))
    if hit:
        return cached_sent
    cfg = pack.get("sentiment") or {}
    stopword_set = {normalize(sw, pack) for sw in (pack.get("stopwords") or []) if sw}
    pos_exact, pos_stemmed, pos_skeleton = _populate_sentiment_maps(
        cfg.get("positive_words"), stopword_set, pack
    )
    neg_exact, neg_stemmed, neg_skeleton = _populate_sentiment_maps(
        cfg.get("negative_words"), stopword_set, pack
    )
    negators = {normalize(n, pack) for n in (cfg.get("negators") or []) if n}
    raw_neg_prefixes = list(cfg.get("negation_prefixes") or []) + _DEFAULT_CONJUGATED_NEG_PREFIXES
    neg_prefixes = sorted(
        {normalize(p, pack) for p in raw_neg_prefixes if p},
        key=len,
        reverse=True,
    )
    affixes = pack.get("stopword_affixes") or {}
    raw_suffixes = affixes.get("suffixes") if affixes.get("suffixes") is not None else _DEFAULT_STOPWORD_SUFFIXES
    trailing_suffixes = sorted(
        (normalize(s, pack) for s in raw_suffixes if s),
        key=len,
        reverse=True,
    )
    intensifiers = {
        normalize(k, pack): float(v)
        for k, v in (cfg.get("intensifiers") or {}).items()
        if k and isinstance(v, (int, float)) and math.isfinite(v)
    }
    threshold = cfg.get("neutral_threshold")
    neutral_threshold = (
        float(threshold)
        if isinstance(threshold, (int, float)) and math.isfinite(threshold) and threshold >= 0
        else 0.15
    )
    cached_sent = (
        pos_exact,
        neg_exact,
        pos_stemmed,
        neg_stemmed,
        pos_skeleton,
        neg_skeleton,
        stopword_set,
        negators,
        neg_prefixes,
        trailing_suffixes,
        intensifiers,
        neutral_threshold,
    )
    _SENTIMENT_CACHE.set(pack_id, (pack,), cached_sent)
    return cached_sent

def _lookup_exact_polarity(token: str, pos_exact: dict, neg_exact: dict) -> float | None:
    if token in pos_exact:
        return pos_exact[token]
    if token in neg_exact:
        return -neg_exact[token]
    return None

def _lookup_base_polarity(
    token: str,
    pos_exact: dict,
    neg_exact: dict,
    pos_stemmed: dict,
    neg_stemmed: dict,
    pos_skeleton: dict,
    neg_skeleton: dict,
    stopword_set: set[str],
    trailing_suffixes: list[str],
    pack: dict,
) -> float | None:
    direct = _lookup_exact_polarity(token, pos_exact, neg_exact)
    if direct is not None:
        return direct
    if token in stopword_set:
        return None
    for sfx in trailing_suffixes:
        if token.endswith(sfx) and len(token) > len(sfx) + 1:
            hit = _lookup_exact_polarity(token[: len(token) - len(sfx)], pos_exact, neg_exact)
            if hit is not None:
                return hit
    stemmed = stem(token, pack)
    if stemmed and stemmed not in stopword_set:
        exact_stem_hit = _lookup_exact_polarity(stemmed, pos_exact, neg_exact)
        if exact_stem_hit is not None:
            return exact_stem_hit
        if stemmed in pos_stemmed:
            return pos_stemmed[stemmed]
        if stemmed in neg_stemmed:
            return -neg_stemmed[stemmed]
    skel = _to_consonant_skeleton(token, pack)
    if len(skel) >= 3:
        if skel in pos_skeleton:
            return pos_skeleton[skel]
        if skel in neg_skeleton:
            return -neg_skeleton[skel]
    return None

def _lookup_token_polarity(
    token: str,
    pos_exact: dict,
    neg_exact: dict,
    pos_stemmed: dict,
    neg_stemmed: dict,
    pos_skeleton: dict,
    neg_skeleton: dict,
    stopword_set: set[str],
    neg_prefixes: list[str],
    trailing_suffixes: list[str],
    pack: dict,
) -> tuple[float, bool] | None:
    direct = _lookup_exact_polarity(token, pos_exact, neg_exact)
    if direct is not None:
        return (direct, False)
    for prefix in neg_prefixes:
        if token.startswith(prefix) and len(token) > len(prefix) + 1:
            remainder = token[len(prefix):]
            base_candidates = [remainder]
            if remainder.startswith("ተ") and len(remainder) > 2:
                base_candidates.append(remainder[1:])
            for base_cand in base_candidates:
                inner = _lookup_base_polarity(
                    base_cand,
                    pos_exact,
                    neg_exact,
                    pos_stemmed,
                    neg_stemmed,
                    pos_skeleton,
                    neg_skeleton,
                    stopword_set,
                    trailing_suffixes,
                    pack,
                )
                if inner is not None:
                    return (-inner, True)
                for sfx in _CONJUGATED_NEG_SUFFIXES:
                    if base_cand.endswith(sfx) and len(base_cand) > len(sfx) + 1:
                        stripped = base_cand[: len(base_cand) - len(sfx)]
                        stripped_inner = _lookup_base_polarity(
                            stripped,
                            pos_exact,
                            neg_exact,
                            pos_stemmed,
                            neg_stemmed,
                            pos_skeleton,
                            neg_skeleton,
                            stopword_set,
                            trailing_suffixes,
                            pack,
                        )
                        if stripped_inner is not None:
                            return (-stripped_inner, True)
    stemmed_hit = _lookup_base_polarity(
        token,
        pos_exact,
        neg_exact,
        pos_stemmed,
        neg_stemmed,
        pos_skeleton,
        neg_skeleton,
        stopword_set,
        trailing_suffixes,
        pack,
    )
    if stemmed_hit is not None:
        return (stemmed_hit, False)
    return None

def analyze_sentiment(text: str, pack: dict) -> dict:
    """
    Performs schema-driven, negation-aware lexicon sentiment analysis on Ethiopic/Amharic text.

    Experimental: lexicon-based sentiment analysis has not yet been benchmarked on a large annotated corpus.
    """
    if not text:
        return {
            "label": "neutral",
            "score": 0.0,
            "raw_score": 0.0,
            "confidence": 0.0,
            "matched": {"positive": [], "negative": [], "negators": []},
        }

    (
        pos_exact,
        neg_exact,
        pos_stemmed,
        neg_stemmed,
        pos_skeleton,
        neg_skeleton,
        stopword_set,
        negators,
        neg_prefixes,
        trailing_suffixes,
        intensifiers,
        neutral_threshold,
    ) = _get_sentiment_cache(pack)
    normalized = normalize(text, pack)
    tokens = word_tokenize(normalized, pack)

    raw_score = 0.0
    pending_intensifier = 1.0
    intensifier_ttl = 0
    negate_next = False
    negate_next_ttl = 0
    consumed_negators: set[int] = set()

    matched_pos = []
    matched_neg = []
    matched_negators = []

    for i, tok in enumerate(tokens):
        if tok in negators:
            matched_negators.append(tok)
            if i not in consumed_negators:
                negate_next = True
                negate_next_ttl = 2
            continue

        if tok in intensifiers:
            pending_intensifier = intensifiers[tok]
            intensifier_ttl = 2
            continue

        hit = _lookup_token_polarity(
            tok,
            pos_exact,
            neg_exact,
            pos_stemmed,
            neg_stemmed,
            pos_skeleton,
            neg_skeleton,
            stopword_set,
            neg_prefixes,
            trailing_suffixes,
            pack,
        )

        if hit is not None:
            delta, negated_by_prefix = hit
            has_trailing = False
            max_lookahead = min(len(tokens) - 1, i + 3)
            for j in range(i + 1, max_lookahead + 1):
                ahead = tokens[j]
                if ahead in negators:
                    has_trailing = True
                    consumed_negators.add(j)
                    break
                if (
                    ahead in intensifiers
                    or _lookup_token_polarity(
                        ahead,
                        pos_exact,
                        neg_exact,
                        pos_stemmed,
                        neg_stemmed,
                        pos_skeleton,
                        neg_skeleton,
                        stopword_set,
                        neg_prefixes,
                        trailing_suffixes,
                        pack,
                    )
                    is not None
                ):
                    break
            is_negated = negate_next or has_trailing

            contribution = delta * pending_intensifier * (-1.0 if is_negated else 1.0)
            raw_score += contribution

            if negated_by_prefix:
                matched_negators.append(tok)
            if contribution >= 0:
                matched_pos.append(tok)
            else:
                matched_neg.append(tok)

            pending_intensifier = 1.0
            intensifier_ttl = 0
            negate_next = False
            negate_next_ttl = 0
        else:
            if negate_next:
                negate_next_ttl -= 1
                if negate_next_ttl <= 0:
                    negate_next = False
            if intensifier_ttl > 0:
                intensifier_ttl -= 1
                if intensifier_ttl <= 0:
                    pending_intensifier = 1.0

    score = math.tanh(raw_score / 2.0)
    label = "neutral"
    if score > neutral_threshold:
        label = "positive"
    elif score < -neutral_threshold:
        label = "negative"

    return {
        "label": label,
        "score": round(score, 4),
        "raw_score": round(raw_score, 4),
        "confidence": round(min(1.0, abs(score)), 4),
        "matched": {"positive": matched_pos, "negative": matched_neg, "negators": matched_negators},
    }

def analyzeSentiment(text: str, pack: dict) -> dict:
    return analyze_sentiment(text, pack)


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
                    norm_cfg.get("expand_labialized"),
                    norm_cfg.get("gemination_collapse_to"),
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
                    boundaries = ["።", "፧", "፨", "፡፡", "?", "!", "."]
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
                sentiment_cfg = pack.get("sentiment") or {}
                merged_lexicon = list(
                    dict.fromkeys(
                        list(stem_cfg.get("lexicon") or [])
                        + list((sentiment_cfg.get("positive_words") or {}).keys())
                        + list((sentiment_cfg.get("negative_words") or {}).keys())
                    )
                )
                self._native_stemmer = PyStemmer(
                    stem_cfg.get("prefixes") or [],
                    stem_cfg.get("suffixes") or [],
                    stem_cfg.get("protected_words") or [],
                    felig_map,
                    char_map or None,
                    stem_cfg.get("suffix_rewrites"),
                    stem_cfg.get("extra_cv_suffixes"),
                    merged_lexicon,
                    stem_cfg.get("min_single_affix_stem_length"),
                )
            except Exception:
                self._native_stemmer = None

    @property
    def is_native_enabled(self) -> bool:
        return _HAS_NATIVE and any(
            x is not None
            for x in (
                self.wasm_normalizer,
                self._native_felig,
                self._native_sera,
                self._native_sentence_tokenizer,
                self._native_lexical_analyzer,
                self._native_stemmer,
            )
        )

    @property
    def isNativeEnabled(self) -> bool:
        return self.is_native_enabled

    @property
    def stopwords(self) -> list:
        return self.pack.get("stopwords") or []

    # JS/CamelCase API
    def normalize(self, text: str, expand_labialized: bool | None = None) -> str:
        if not text:
            return ""
        if self.wasm_normalizer:
            try:
                return self.wasm_normalizer.normalize(text, expand_labialized)
            except Exception:
                pass
        return normalize(text, self.pack, expand_labialized)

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

    def ethiopicToArabicNumber(self, token: str) -> int | None:
        return ethiopic_to_arabic_number(token, self.pack)

    def analyzeSentiment(self, text: str) -> dict:
        return analyze_sentiment(text, self.pack)

    def stem(
        self,
        word: str,
        mode: str = "light",
        min_single_affix_stem_length: int | None = None,
    ) -> str:
        if not word:
            return ""
        if self._native_stemmer:
            try:
                return self._native_stemmer.stem(word, mode, min_single_affix_stem_length)
            except Exception:
                pass
        return stem(word, self.pack, mode, min_single_affix_stem_length)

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

    def feligTransliterate(self, word: str, lang: str, on_unmapped: str = "passthrough") -> str:
        if not word:
            return ""
        if self._native_felig:
            if on_unmapped != "passthrough" and hasattr(self._native_felig, "to_latin_with_mode"):
                return (
                    self._native_felig.to_latin_with_mode(word, on_unmapped)
                    if lang == "am"
                    else self._native_felig.from_latin_with_mode(word, on_unmapped)
                )
            if on_unmapped == "passthrough":
                try:
                    return self._native_felig.to_latin(word) if lang == "am" else self._native_felig.from_latin(word)
                except Exception:
                    pass
        return felig_transliterate(word, lang, self.pack, on_unmapped)

    def seraTransliterate(self, word: str, lang: str, on_unmapped: str = "passthrough") -> str:
        if not word:
            return ""
        if self._native_sera:
            if on_unmapped != "passthrough" and hasattr(self._native_sera, "to_latin_with_mode"):
                return (
                    self._native_sera.to_latin_with_mode(word, on_unmapped)
                    if lang == "am"
                    else self._native_sera.from_latin_with_mode(word, on_unmapped)
                )
            if on_unmapped == "passthrough":
                try:
                    return self._native_sera.to_latin(word) if lang == "am" else self._native_sera.from_latin(word)
                except Exception:
                    pass
        return sera_transliterate(word, lang, self.pack, on_unmapped)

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

    def felig_transliterate(self, word: str, lang: str, on_unmapped: str = "passthrough") -> str:
        return self.feligTransliterate(word, lang, on_unmapped)

    def sera_transliterate(self, word: str, lang: str, on_unmapped: str = "passthrough") -> str:
        return self.seraTransliterate(word, lang, on_unmapped)

    def index_documents(self, docs: list) -> dict:
        return self.indexDocuments(docs)

    def index_query(self, query: str) -> dict:
        return self.indexQuery(query)

    def weigh_terms(self, index: dict, type_of_index: str) -> dict:
        return self.weighTerms(index, type_of_index)

    def analyze_sentiment(self, text: str) -> dict:
        return self.analyzeSentiment(text)

    def ethiopic_to_arabic_number(self, token: str) -> int | None:
        return self.ethiopicToArabicNumber(token)


from .spacy_tokenizer import get_spacy_tokenizer  # noqa: E402,F401
