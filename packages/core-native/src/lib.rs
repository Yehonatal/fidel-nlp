use std::collections::{BTreeMap, HashMap, HashSet};
use wasm_bindgen::prelude::*;

#[cfg(feature = "python")]
pub mod python;

const SENTENCE_DOT_PLACEHOLDER: char = '\u{E000}';

pub struct Normalizer {
    char_map: HashMap<char, String>,
    labialized_map: HashMap<char, String>,
    gemination_threshold: Option<usize>,
    gemination_collapse_to: Option<usize>,
    default_expand_labialized: bool,
}

impl Normalizer {
    pub fn new(
        char_map: HashMap<char, String>,
        labialized_map: HashMap<char, String>,
        gemination_threshold: Option<usize>,
    ) -> Self {
        Self::with_options(char_map, labialized_map, gemination_threshold, None, false)
    }

    pub fn with_options(
        char_map: HashMap<char, String>,
        labialized_map: HashMap<char, String>,
        gemination_threshold: Option<usize>,
        gemination_collapse_to: Option<usize>,
        default_expand_labialized: bool,
    ) -> Self {
        Normalizer {
            char_map,
            labialized_map,
            gemination_threshold,
            gemination_collapse_to,
            default_expand_labialized,
        }
    }

    pub fn normalize(&self, text: &str) -> String {
        self.normalize_with_options(text, None)
    }

    pub fn normalize_with_options(&self, text: &str, expand_labialized: Option<bool>) -> String {
        if text.is_empty() {
            return String::new();
        }

        let apply_labialized =
            expand_labialized.unwrap_or(self.default_expand_labialized) && !self.labialized_map.is_empty();

        // 1 & 2. Apply char_map and (if enabled) labialized_map in a single pass
        let mut normalized = String::with_capacity(text.len());
        if self.char_map.is_empty() && !apply_labialized {
            normalized.push_str(text);
        } else {
            for c in text.chars() {
                if let Some(mapped) = self.char_map.get(&c) {
                    if apply_labialized && mapped.chars().count() == 1 {
                        if let Some(mc) = mapped.chars().next() {
                            if let Some(lab) = self.labialized_map.get(&mc) {
                                normalized.push_str(lab);
                                continue;
                            }
                        }
                    }
                    normalized.push_str(mapped);
                    continue;
                }
                if apply_labialized {
                    if let Some(mapped_str) = self.labialized_map.get(&c) {
                        normalized.push_str(mapped_str);
                        continue;
                    }
                }
                normalized.push(c);
            }
        }

        // 3. Collapse gemination (skip pass completely when threshold is None or 0)
        if let Some(threshold) = self.gemination_threshold {
            if threshold > 0 {
                let (min_run, collapse_to) = match self.gemination_collapse_to {
                    Some(ct) if ct > 0 => (threshold, ct),
                    _ => (threshold + 1, threshold),
                };

                let mut collapsed = String::with_capacity(normalized.len());
                let mut chars_iter = normalized.chars().peekable();

                while let Some(c) = chars_iter.next() {
                    collapsed.push(c);
                    if c.is_whitespace() {
                        continue;
                    }

                    let mut count = 1;
                    while let Some(&next_c) = chars_iter.peek() {
                        if next_c == c {
                            count += 1;
                            chars_iter.next();
                        } else {
                            break;
                        }
                    }

                    let repeat_extra = if count >= min_run {
                        collapse_to.saturating_sub(1)
                    } else {
                        count - 1
                    };
                    for _ in 0..repeat_extra {
                        collapsed.push(c);
                    }
                }
                normalized = collapsed;
            }
        }

        normalized
    }

    pub fn normalize_batch(&self, texts: &[String]) -> Vec<String> {
        texts.iter().map(|t| self.normalize(t)).collect()
    }
}

#[wasm_bindgen]
pub struct WasmNormalizer {
    inner: Normalizer,
}

#[wasm_bindgen]
impl WasmNormalizer {
    #[wasm_bindgen(constructor)]
    pub fn new(
        char_map_val: JsValue,
        labialized_map_val: JsValue,
        gemination_threshold_val: JsValue,
        expand_labialized_val: JsValue,
        gemination_collapse_to_val: JsValue,
    ) -> Result<WasmNormalizer, JsValue> {
        let char_map: HashMap<String, String> = serde_wasm_bindgen::from_value(char_map_val)?;
        let labialized_map: HashMap<String, String> =
            serde_wasm_bindgen::from_value(labialized_map_val)?;
        let gemination_threshold: Option<usize> =
            serde_wasm_bindgen::from_value(gemination_threshold_val)?;
        let expand_labialized: Option<bool> = if expand_labialized_val.is_undefined() || expand_labialized_val.is_null() {
            None
        } else {
            serde_wasm_bindgen::from_value(expand_labialized_val)?
        };
        let gemination_collapse_to: Option<usize> =
            if gemination_collapse_to_val.is_undefined() || gemination_collapse_to_val.is_null() {
                None
            } else {
                serde_wasm_bindgen::from_value(gemination_collapse_to_val)?
            };

        let mut rust_char_map = HashMap::new();
        for (k, v) in char_map {
            if let Some(kc) = k.chars().next() {
                rust_char_map.insert(kc, v);
            }
        }

        let mut rust_labialized_map = HashMap::new();
        for (k, v) in labialized_map {
            if let Some(kc) = k.chars().next() {
                rust_labialized_map.insert(kc, v);
            }
        }

        Ok(WasmNormalizer {
            inner: Normalizer::with_options(
                rust_char_map,
                rust_labialized_map,
                gemination_threshold,
                gemination_collapse_to,
                expand_labialized.unwrap_or(false),
            ),
        })
    }

    pub fn normalize(&self, text: &str) -> String {
        self.inner.normalize(text)
    }

    pub fn normalize_with_options(&self, text: &str, expand_labialized: Option<bool>) -> String {
        self.inner.normalize_with_options(text, expand_labialized)
    }

    pub fn normalize_batch(&self, texts_val: JsValue) -> Result<JsValue, JsValue> {
        let texts: Vec<String> = serde_wasm_bindgen::from_value(texts_val)?;
        let results = self.inner.normalize_batch(&texts);
        serde_wasm_bindgen::to_value(&results).map_err(|e| JsValue::from_str(&e.to_string()))
    }
}

// ── Transliterator ────────────────────────────────────────────────────────────

fn is_preserved_char(c: char) -> bool {
    c.is_whitespace()
        || ('0'..='9').contains(&c)
        || matches!(
            c,
            '።' | '፣' | '፤' | '፦' | '፡' | '?' | '.' | ',' | '!' | ':' | ';'
        )
}

pub enum UnmappedBehavior {
    Passthrough,
    Strip,
    Error,
}

impl UnmappedBehavior {
    pub fn parse(mode: &str) -> Result<Self, String> {
        match mode {
            "passthrough" | "" => Ok(UnmappedBehavior::Passthrough),
            "strip" => Ok(UnmappedBehavior::Strip),
            "error" => Ok(UnmappedBehavior::Error),
            _ => Err(format!("Invalid on_unmapped mode: '{}'", mode)),
        }
    }
}

pub struct Transliterator {
    to_latin_map: HashMap<char, String>,
    reverse_map: HashMap<String, String>,
    max_key_len_chars: usize,
}

impl Transliterator {
    pub fn new(
        lookup_map: HashMap<String, String>,
        char_map: Option<HashMap<String, String>>,
    ) -> Self {
        let mut to_latin_map = HashMap::with_capacity(lookup_map.len());
        for (k, v) in &lookup_map {
            if let Some(kc) = k.chars().next() {
                if k.chars().count() == 1 {
                    to_latin_map.insert(kc, v.clone());
                }
            }
        }

        let ordered_map: BTreeMap<&String, &String> = lookup_map.iter().collect();

        let mut reverse_map: HashMap<String, String> = HashMap::with_capacity(lookup_map.len());
        let mut max_key_len_chars = 1usize;

        // Pass 1: prefer canonical Ethiopic keys not mapped away by char_map
        // Iterating BTreeMap ensures deterministic Unicode codepoint order matching JS insertion order.
        for (&k, &v) in &ordered_map {
            if v.is_empty() {
                continue;
            }
            if let Some(ref cm) = char_map {
                if cm.contains_key(k) {
                    continue;
                }
            }
            if !reverse_map.contains_key(v) {
                let char_len = v.chars().count();
                if char_len > max_key_len_chars {
                    max_key_len_chars = char_len;
                }
                reverse_map.insert(v.clone(), k.clone());
            }
        }

        // Pass 2: fill any remaining values
        for (&k, &v) in &ordered_map {
            if v.is_empty() {
                continue;
            }
            if !reverse_map.contains_key(v) {
                let char_len = v.chars().count();
                if char_len > max_key_len_chars {
                    max_key_len_chars = char_len;
                }
                reverse_map.insert(v.clone(), k.clone());
            }
        }

        Transliterator {
            to_latin_map,
            reverse_map,
            max_key_len_chars,
        }
    }

    pub fn to_latin(&self, text: &str) -> String {
        self.to_latin_behavior(text, UnmappedBehavior::Passthrough)
            .unwrap_or_default()
    }

    pub fn to_latin_with_mode(&self, text: &str, mode: &str) -> Result<String, String> {
        let behavior = UnmappedBehavior::parse(mode)?;
        self.to_latin_behavior(text, behavior)
    }

    fn to_latin_behavior(&self, text: &str, behavior: UnmappedBehavior) -> Result<String, String> {
        if text.is_empty() {
            return Ok(String::new());
        }
        let mut out = String::with_capacity(text.len() * 2);
        for c in text.chars() {
            if let Some(mapped) = self.to_latin_map.get(&c) {
                out.push_str(mapped);
            } else if is_preserved_char(c) {
                out.push(c);
            } else {
                match behavior {
                    UnmappedBehavior::Passthrough => out.push(c),
                    UnmappedBehavior::Strip => {}
                    UnmappedBehavior::Error => {
                        return Err(format!("Unmapped character during transliteration: '{}'", c));
                    }
                }
            }
        }
        Ok(out)
    }

    pub fn from_latin(&self, text: &str) -> String {
        self.from_latin_behavior(text, UnmappedBehavior::Passthrough)
            .unwrap_or_default()
    }

    pub fn from_latin_with_mode(&self, text: &str, mode: &str) -> Result<String, String> {
        let behavior = UnmappedBehavior::parse(mode)?;
        self.from_latin_behavior(text, behavior)
    }

    fn from_latin_behavior(&self, text: &str, behavior: UnmappedBehavior) -> Result<String, String> {
        if text.is_empty() {
            return Ok(String::new());
        }
        let char_offsets: Vec<(usize, char)> = text.char_indices().collect();
        let total_chars = char_offsets.len();
        let mut out = String::with_capacity(text.len());
        let mut i = 0;

        while i < total_chars {
            let (byte_start, ch) = char_offsets[i];
            if is_preserved_char(ch) {
                out.push(ch);
                i += 1;
                continue;
            }

            let max_len = self.max_key_len_chars.min(total_chars - i);
            let mut matched = false;
            for len in (1..=max_len).rev() {
                let byte_end = if i + len < total_chars {
                    char_offsets[i + len].0
                } else {
                    text.len()
                };
                let slice = &text[byte_start..byte_end];
                if let Some(found) = self.reverse_map.get(slice) {
                    out.push_str(found);
                    i += len;
                    matched = true;
                    break;
                }
            }

            if !matched {
                match behavior {
                    UnmappedBehavior::Passthrough => out.push(ch),
                    UnmappedBehavior::Strip => {}
                    UnmappedBehavior::Error => {
                        return Err(format!(
                            "Unmapped character during reverse transliteration: '{}'",
                            ch
                        ));
                    }
                }
                i += 1;
            }
        }

        Ok(out)
    }
}

#[wasm_bindgen]
pub struct WasmTransliterator {
    inner: Transliterator,
}

#[wasm_bindgen]
impl WasmTransliterator {
    #[wasm_bindgen(constructor)]
    pub fn new(
        lookup_map_val: JsValue,
        char_map_val: JsValue,
    ) -> Result<WasmTransliterator, JsValue> {
        let lookup_map: HashMap<String, String> = serde_wasm_bindgen::from_value(lookup_map_val)?;
        let char_map: Option<HashMap<String, String>> =
            serde_wasm_bindgen::from_value(char_map_val)?;
        Ok(WasmTransliterator {
            inner: Transliterator::new(lookup_map, char_map),
        })
    }

    pub fn to_latin(&self, text: &str) -> String {
        self.inner.to_latin(text)
    }

    pub fn from_latin(&self, text: &str) -> String {
        self.inner.from_latin(text)
    }

    pub fn to_latin_with_mode(&self, text: &str, mode: &str) -> Result<String, JsValue> {
        self.inner
            .to_latin_with_mode(text, mode)
            .map_err(|e| JsError::new(&e).into())
    }

    pub fn from_latin_with_mode(&self, text: &str, mode: &str) -> Result<String, JsValue> {
        self.inner
            .from_latin_with_mode(text, mode)
            .map_err(|e| JsError::new(&e).into())
    }
}

// ── SentenceTokenizer ─────────────────────────────────────────────────────────

const DEFAULT_ETHIOPIC_RANGES: [(u32, u32); 4] = [
    (0x1200, 0x137F),
    (0x1380, 0x139F),
    (0x2D80, 0x2DDF),
    (0xAB00, 0xAB2F),
];

fn parse_unicode_ranges(ranges: Option<Vec<String>>) -> Vec<(u32, u32)> {
    match ranges {
        Some(list) if !list.is_empty() => {
            let mut parsed = Vec::with_capacity(list.len());
            for item in list {
                let mut parts = item.split('-');
                let start_hex = parts.next().unwrap_or("");
                let end_hex = parts.next().unwrap_or(start_hex);
                if let (Ok(start), Ok(end)) = (
                    u32::from_str_radix(start_hex.trim(), 16),
                    u32::from_str_radix(end_hex.trim(), 16),
                ) {
                    if start <= end {
                        parsed.push((start, end));
                    }
                }
            }
            if parsed.is_empty() {
                DEFAULT_ETHIOPIC_RANGES.to_vec()
            } else {
                parsed
            }
        }
        _ => DEFAULT_ETHIOPIC_RANGES.to_vec(),
    }
}

fn is_in_ranges(c: char, ranges: &[(u32, u32)]) -> bool {
    let cp = c as u32;
    ranges.iter().any(|&(start, end)| cp >= start && cp <= end)
}

fn protect_script_initialisms(text: &str, ranges: &[(u32, u32)]) -> String {
    let chars: Vec<char> = text.chars().collect();
    let len = chars.len();
    let mut out = String::with_capacity(text.len());
    let mut i = 0;

    while i < len {
        let prev_ok = i == 0 || chars[i - 1].is_whitespace();
        if prev_ok && is_in_ranges(chars[i], ranges) {
            let mut j = i + 1;
            let mut pair_count = 0;
            while j + 1 < len && chars[j] == '.' && is_in_ranges(chars[j + 1], ranges) {
                pair_count += 1;
                j += 2;
            }
            if pair_count > 0 {
                let mut end = j;
                if end < len && chars[end] == '.' {
                    end += 1;
                }
                let next_ok = end == len
                    || chars[end].is_whitespace()
                    || matches!(chars[end], '።' | '፧' | '፨' | '?' | '!');
                if next_ok {
                    for &c in &chars[i..end] {
                        if c == '.' {
                            out.push(SENTENCE_DOT_PLACEHOLDER);
                        } else {
                            out.push(c);
                        }
                    }
                    i = end;
                    continue;
                }
            }
        }
        out.push(chars[i]);
        i += 1;
    }

    out
}

fn protect_decimal_dots(text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let len = chars.len();
    let mut out = String::with_capacity(text.len());
    for i in 0..len {
        if chars[i] == '.'
            && i > 0
            && i + 1 < len
            && chars[i - 1].is_ascii_digit()
            && chars[i + 1].is_ascii_digit()
        {
            out.push(SENTENCE_DOT_PLACEHOLDER);
        } else {
            out.push(chars[i]);
        }
    }
    out
}

fn is_token_letter(c: char) -> bool {
    let cp = c as u32;
    (0x1200..=0x135F).contains(&cp)
        || (0x1380..=0x139F).contains(&cp)
        || (0x2D80..=0x2DDF).contains(&cp)
        || (0xAB00..=0xAB2F).contains(&cp)
        || c.is_ascii_alphanumeric()
}

fn replace_at_token_boundaries(text: &str, key: &str, replacement: &str) -> String {
    if key.is_empty() || !text.contains(key) {
        return text.to_string();
    }
    let has_sep = key.contains('/') || key.contains('.');
    let mut out = String::with_capacity(text.len());
    let mut pos = 0;
    while pos < text.len() {
        if let Some(rel) = text[pos..].find(key) {
            let start = pos + rel;
            let end = start + key.len();
            let prev_char = text[..start].chars().next_back();
            let prev_ok = start == 0
                || !prev_char.map(is_token_letter).unwrap_or(false)
                || (has_sep
                    && matches!(prev_char, Some('የ' | 'በ' | 'ከ' | 'ለ'))
                    && text[..start - prev_char.unwrap().len_utf8()]
                        .chars()
                        .next_back()
                        .map(|c| !is_token_letter(c))
                        .unwrap_or(true));
            let next_ok = end == text.len()
                || !text[end..]
                    .chars()
                    .next()
                    .map(is_token_letter)
                    .unwrap_or(false);
            if prev_ok && next_ok {
                out.push_str(&text[pos..start]);
                out.push_str(replacement);
                pos = end;
            } else {
                let ch_len = text[start..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
                out.push_str(&text[pos..start + ch_len]);
                pos = start + ch_len;
            }
        } else {
            out.push_str(&text[pos..]);
            break;
        }
    }
    out
}

pub struct SentenceTokenizer {
    boundary_chars: HashSet<char>,
    multi_boundaries: Vec<String>,
    sorted_dot_exceptions: Vec<(String, String)>,
    unicode_ranges: Vec<(u32, u32)>,
    protects_dot: bool,
}

impl SentenceTokenizer {
    pub fn new(
        sentence_boundaries: Vec<String>,
        exception_keys: Vec<String>,
        unicode_ranges: Option<Vec<String>>,
    ) -> Self {
        let boundaries = if sentence_boundaries.is_empty() {
            Vec::new()
        } else {
            sentence_boundaries
        };

        let mut boundary_chars = HashSet::new();
        let mut multi_boundaries = Vec::new();
        for b in &boundaries {
            if b.chars().count() > 1 {
                multi_boundaries.push(b.clone());
            } else if let Some(c) = b.chars().next() {
                boundary_chars.insert(c);
            }
        }
        multi_boundaries.sort_by(|a, b| b.chars().count().cmp(&a.chars().count()));
        let protects_dot = boundary_chars.contains(&'.');

        let mut dot_keys: Vec<String> = exception_keys
            .into_iter()
            .filter(|k| k.contains('.'))
            .collect();
        dot_keys.sort_by(|a, b| b.chars().count().cmp(&a.chars().count()));

        let sorted_dot_exceptions = dot_keys
            .into_iter()
            .map(|k| {
                let replaced = k.replace('.', &SENTENCE_DOT_PLACEHOLDER.to_string());
                (k, replaced)
            })
            .collect();

        SentenceTokenizer {
            boundary_chars,
            multi_boundaries,
            sorted_dot_exceptions,
            unicode_ranges: parse_unicode_ranges(unicode_ranges),
            protects_dot,
        }
    }

    pub fn tokenize(&self, text: &str) -> Vec<String> {
        if text.is_empty() {
            return Vec::new();
        }
        if self.boundary_chars.is_empty() && self.multi_boundaries.is_empty() {
            return vec![text.to_string()];
        }

        let mut prepared = text.to_string();
        if self.protects_dot {
            for (abbr, masked) in &self.sorted_dot_exceptions {
                if prepared.contains(abbr.as_str()) {
                    prepared = replace_at_token_boundaries(&prepared, abbr.as_str(), masked.as_str());
                }
            }
            prepared = protect_script_initialisms(&prepared, &self.unicode_ranges);
            prepared = protect_decimal_dots(&prepared);
        }

        const MULTI_SENTENCE_SPLIT_MARKER: &str = "\u{E001}";
        for mb in &self.multi_boundaries {
            if prepared.contains(mb.as_str()) {
                prepared = prepared.replace(mb.as_str(), MULTI_SENTENCE_SPLIT_MARKER);
            }
        }

        let placeholder_str = SENTENCE_DOT_PLACEHOLDER.to_string();
        prepared
            .split(|c| c == '\u{E001}' || self.boundary_chars.contains(&c))
            .filter_map(|part| {
                let restored = if self.protects_dot {
                    part.replace(&placeholder_str, ".")
                } else {
                    part.to_string()
                };
                let trimmed = restored.trim();
                if trimmed.is_empty() {
                    None
                } else {
                    Some(trimmed.to_string())
                }
            })
            .collect()
    }
}

#[wasm_bindgen]
pub struct WasmSentenceTokenizer {
    inner: SentenceTokenizer,
}

#[wasm_bindgen]
impl WasmSentenceTokenizer {
    #[wasm_bindgen(constructor)]
    pub fn new(
        sentence_boundaries_val: JsValue,
        exception_keys_val: JsValue,
        unicode_ranges_val: JsValue,
    ) -> Result<WasmSentenceTokenizer, JsValue> {
        let boundaries: Vec<String> = serde_wasm_bindgen::from_value(sentence_boundaries_val)?;
        let exception_keys: Vec<String> = serde_wasm_bindgen::from_value(exception_keys_val)?;
        let unicode_ranges: Option<Vec<String>> =
            serde_wasm_bindgen::from_value(unicode_ranges_val)?;
        Ok(WasmSentenceTokenizer {
            inner: SentenceTokenizer::new(boundaries, exception_keys, unicode_ranges),
        })
    }

    pub fn tokenize(&self, text: &str) -> Result<JsValue, JsValue> {
        let sentences = self.inner.tokenize(text);
        serde_wasm_bindgen::to_value(&sentences).map_err(|e| JsValue::from_str(&e.to_string()))
    }
}

// ── LexicalAnalyzer ───────────────────────────────────────────────────────────

fn is_lex_stripped_char(c: char) -> bool {
    matches!(
        c,
        '.' | '?'
            | '"'
            | '\''
            | ','
            | '/'
            | '#'
            | '!'
            | '$'
            | '%'
            | '^'
            | '&'
            | '*'
            | ';'
            | ':'
            | '፡'
            | '፣'
            | '፤'
            | '።'
            | '፥'
            | '፦'
            | '፧'
            | '፨'
            | '«'
            | '»'
            | '{'
            | '}'
            | '='
            | '-'
            | '_'
            | '`'
            | '~'
            | '('
            | ')'
            | '፩'
            | '፪'
            | '፫'
            | '፬'
            | '፭'
            | '፮'
            | '፯'
            | '፰'
            | '፱'
            | '፲'
            | '፳'
            | '፴'
            | '፵'
            | '፶'
            | '፷'
            | '፸'
            | '፹'
            | '፺'
            | '፻'
            | '፼'
            | '0'..='9'
    )
}

pub struct LexicalAnalyzer {
    sorted_exceptions: Vec<(String, String)>,
}

impl LexicalAnalyzer {
    pub fn new(exceptions: HashMap<String, Vec<String>>) -> Self {
        let mut entries: Vec<(String, String)> = exceptions
            .into_iter()
            .map(|(k, v)| (k, v.join(" ")))
            .collect();
        entries.sort_by(|a, b| b.0.chars().count().cmp(&a.0.chars().count()));
        LexicalAnalyzer {
            sorted_exceptions: entries,
        }
    }

    pub fn analyze(&self, corpus: &str) -> String {
        if corpus.is_empty() {
            return String::new();
        }

        let mut text = corpus.to_string();
        for (key, expansion) in &self.sorted_exceptions {
            if text.contains(key.as_str()) {
                text = replace_at_token_boundaries(&text, key.as_str(), expansion.as_str());
            }
        }

        // Replace punctuation/numbers with ' ' and collapse runs of >=2 whitespace chars into ' '
        let mut out = String::with_capacity(text.len());
        let mut ws_run = 0usize;
        let mut last_ws = ' ';

        for c in text.chars() {
            let mapped = if is_lex_stripped_char(c) { ' ' } else { c };
            if mapped.is_whitespace() {
                if ws_run == 0 {
                    last_ws = mapped;
                }
                ws_run += 1;
            } else {
                if ws_run == 1 {
                    out.push(last_ws);
                } else if ws_run >= 2 {
                    out.push(' ');
                }
                ws_run = 0;
                out.push(mapped);
            }
        }

        if ws_run == 1 {
            out.push(last_ws);
        } else if ws_run >= 2 {
            out.push(' ');
        }

        out
    }
}

#[wasm_bindgen]
pub struct WasmLexicalAnalyzer {
    inner: LexicalAnalyzer,
}

#[wasm_bindgen]
impl WasmLexicalAnalyzer {
    #[wasm_bindgen(constructor)]
    pub fn new(exceptions_val: JsValue) -> Result<WasmLexicalAnalyzer, JsValue> {
        let exceptions: HashMap<String, Vec<String>> =
            serde_wasm_bindgen::from_value(exceptions_val)?;
        Ok(WasmLexicalAnalyzer {
            inner: LexicalAnalyzer::new(exceptions),
        })
    }

    pub fn analyze(&self, corpus: &str) -> String {
        self.inner.analyze(corpus)
    }
}

// ── Stemmer ───────────────────────────────────────────────────────────────────

fn is_latin_vowel(c: char) -> bool {
    matches!(c.to_ascii_lowercase(), 'a' | 'e' | 'i' | 'o' | 'u')
}

#[derive(Clone, Debug)]
struct AffixEntry {
    cv: String,
    raw_len: usize,
    raw: String,
}

pub struct Stemmer {
    raw_prefixes: Vec<String>,
    prefixes: Vec<AffixEntry>,
    suffixes: Vec<AffixEntry>,
    protected_set: HashSet<String>,
    lexicon_set: HashSet<String>,
    default_min_single_len: usize,
    char_map: HashMap<char, char>,
    transliterator: Transliterator,
}

impl Stemmer {
    pub fn new(
        raw_prefixes: Vec<String>,
        raw_suffixes: Vec<String>,
        protected_words: Vec<String>,
        felig_map: HashMap<String, String>,
        char_map: Option<HashMap<String, String>>,
        suffix_rewrites: Option<HashMap<String, String>>,
        extra_cv_suffixes: Option<Vec<String>>,
    ) -> Self {
        Self::with_lexicon(
            raw_prefixes,
            raw_suffixes,
            protected_words,
            felig_map,
            char_map,
            suffix_rewrites,
            extra_cv_suffixes,
            None,
            None,
        )
    }

    pub fn with_lexicon(
        raw_prefixes: Vec<String>,
        raw_suffixes: Vec<String>,
        protected_words: Vec<String>,
        felig_map: HashMap<String, String>,
        char_map: Option<HashMap<String, String>>,
        suffix_rewrites: Option<HashMap<String, String>>,
        extra_cv_suffixes: Option<Vec<String>>,
        lexicon: Option<Vec<String>>,
        min_single_affix_stem_length: Option<usize>,
    ) -> Self {
        let mut rust_char_map = HashMap::new();
        if let Some(ref cm) = char_map {
            for (k, v) in cm {
                if let (Some(kc), Some(vc)) = (k.chars().next(), v.chars().next()) {
                    rust_char_map.insert(kc, vc);
                }
            }
        }

        let norm_with_map = |s: &str| -> String {
            if rust_char_map.is_empty() {
                s.to_string()
            } else {
                s.chars()
                    .map(|c| *rust_char_map.get(&c).unwrap_or(&c))
                    .collect()
            }
        };

        let transliterator = Transliterator::new(felig_map, char_map);

        let effective_rewrites: HashMap<String, String> = match suffix_rewrites {
            Some(map) => map,
            None => {
                let mut defaults = HashMap::new();
                defaults.insert("ዎ".to_string(), "ኦ".to_string());
                defaults
            }
        };

        let effective_extra_cv: Vec<String> = match extra_cv_suffixes {
            Some(list) => list,
            None => vec!["tWa".to_string(), "tuWa".to_string(), "Wa".to_string()],
        };

        let mut sfx_map: HashMap<String, AffixEntry> = HashMap::new();
        let mut add_sfx = |cv: String, raw_len: usize, raw: String| {
            if cv.is_empty() {
                return;
            }
            let replace = match sfx_map.get(&cv) {
                Some(existing) => raw_len > existing.raw_len,
                None => true,
            };
            if replace {
                sfx_map.insert(cv.clone(), AffixEntry { cv, raw_len, raw });
            }
        };

        for suffix in &raw_suffixes {
            let raw_len = suffix.chars().count();
            let norm_sfx = norm_with_map(suffix);
            let t = transliterator.to_latin(&norm_sfx);
            add_sfx(t, raw_len, norm_sfx);
            for (from_prefix, to_prefix) in &effective_rewrites {
                if let Some(rest) = suffix.strip_prefix(from_prefix.as_str()) {
                    let mut alt = String::from(to_prefix.as_str());
                    alt.push_str(rest);
                    let norm_alt = norm_with_map(&alt);
                    let alt_t = transliterator.to_latin(&norm_alt);
                    add_sfx(alt_t, raw_len, norm_alt);
                }
            }
        }
        for extra in effective_extra_cv {
            if !extra.is_empty() {
                let raw_len = if extra == "Wa" { 1 } else { 2 };
                add_sfx(extra.clone(), raw_len, extra);
            }
        }

        let mut pfx_map: HashMap<String, AffixEntry> = HashMap::new();
        for prefix in &raw_prefixes {
            let raw_len = prefix.chars().count();
            let norm_pfx = norm_with_map(prefix);
            let t = transliterator.to_latin(&norm_pfx);
            if !t.is_empty() && !pfx_map.contains_key(&t) {
                pfx_map.insert(
                    t.clone(),
                    AffixEntry {
                        cv: t,
                        raw_len,
                        raw: norm_pfx,
                    },
                );
            }
        }

        let mut suffixes: Vec<AffixEntry> = sfx_map.into_values().collect();
        suffixes.sort_by(|a, b| b.cv.len().cmp(&a.cv.len()).then_with(|| a.cv.cmp(&b.cv)));

        let mut prefixes: Vec<AffixEntry> = pfx_map.into_values().collect();
        prefixes.sort_by(|a, b| b.cv.len().cmp(&a.cv.len()).then_with(|| a.cv.cmp(&b.cv)));

        let protected_set: HashSet<String> = protected_words
            .into_iter()
            .filter(|w| !w.is_empty())
            .map(|w| norm_with_map(&w))
            .collect();

        let mut lexicon_set: HashSet<String> = protected_set.clone();
        if let Some(lex) = lexicon {
            for w in lex {
                if !w.is_empty() {
                    lexicon_set.insert(norm_with_map(&w));
                }
            }
        }

        let norm_raw_prefixes: Vec<String> = raw_prefixes
            .into_iter()
            .map(|p| norm_with_map(&p))
            .collect();

        Stemmer {
            raw_prefixes: norm_raw_prefixes,
            prefixes,
            suffixes,
            protected_set,
            lexicon_set,
            default_min_single_len: min_single_affix_stem_length.unwrap_or(3),
            char_map: rust_char_map,
            transliterator,
        }
    }

    fn normalize_homophones(&self, word: &str) -> String {
        if self.char_map.is_empty() {
            return word.to_string();
        }
        let mut out = String::with_capacity(word.len());
        for c in word.chars() {
            out.push(*self.char_map.get(&c).unwrap_or(&c));
        }
        out
    }

    fn match_protected(&self, candidate: &str) -> Option<String> {
        if self.protected_set.is_empty() || candidate.is_empty() {
            return None;
        }
        let norm_cand = self.normalize_homophones(candidate);
        if self.protected_set.contains(&norm_cand) {
            return Some(norm_cand);
        }
        for prefix in &self.raw_prefixes {
            if let Some(stripped) = norm_cand.strip_prefix(prefix.as_str()) {
                if self.protected_set.contains(stripped) {
                    return Some(stripped.to_string());
                }
            }
        }
        None
    }

    fn match_protected_cv(&self, cv: &str) -> Option<String> {
        if self.protected_set.is_empty() || cv.is_empty() {
            return None;
        }
        let direct = self.transliterator.from_latin(cv);
        if let Some(hit) = self.match_protected(&direct) {
            return Some(hit);
        }
        let mut with_a = String::with_capacity(cv.len() + 1);
        with_a.push_str(cv);
        with_a.push('a');
        let restored = self.transliterator.from_latin(&with_a);
        self.match_protected(&restored)
    }

    fn can_strip_affix(
        &self,
        candidate_cv: &str,
        affix: &AffixEntry,
        is_light: bool,
        min_single_len: usize,
    ) -> bool {
        if candidate_cv.is_empty() {
            return false;
        }
        let am = self.transliterator.from_latin(candidate_cv);
        let len = am.chars().count();
        if !is_light {
            return len >= 2;
        }
        if affix.raw_len == 1 || matches!(affix.raw.as_str(), "እን" | "አት") {
            if len >= min_single_len {
                return true;
            }
            if len >= 2 {
                if self.lexicon_set.contains(&am) {
                    return true;
                }
                let mut with_a = String::with_capacity(candidate_cv.len() + 1);
                with_a.push_str(candidate_cv);
                with_a.push('a');
                let am_a = self.transliterator.from_latin(&with_a);
                if self.lexicon_set.contains(&am_a) {
                    return true;
                }
            }
            return false;
        }
        len >= 2
    }

    fn try_restore_elided_a(&self, candidate_cv: &str, stripped_cv: &str) -> String {
        if !stripped_cv.starts_with('a') {
            return candidate_cv.to_string();
        }
        let direct = self.transliterator.from_latin(candidate_cv);
        if self.lexicon_set.contains(&direct) || self.protected_set.contains(&direct) {
            return candidate_cv.to_string();
        }
        let mut restored_cv = String::with_capacity(candidate_cv.len() + 1);
        restored_cv.push_str(candidate_cv);
        restored_cv.push('a');
        let restored = self.transliterator.from_latin(&restored_cv);
        if self.lexicon_set.contains(&restored) || self.protected_set.contains(&restored) {
            restored_cv
        } else {
            candidate_cv.to_string()
        }
    }

    pub fn stem(&self, word: &str) -> String {
        self.stem_with_mode(word, "light", None)
    }

    pub fn stem_with_mode(
        &self,
        word: &str,
        mode: &str,
        min_single_affix_stem_length: Option<usize>,
    ) -> String {
        if word.is_empty() {
            return String::new();
        }

        let is_light = mode != "aggressive";
        let min_single_len = min_single_affix_stem_length.unwrap_or(self.default_min_single_len);
        let norm_word = self.normalize_homophones(word);

        if let Some(hit) = self.match_protected(word) {
            return hit;
        }
        if norm_word != word {
            if let Some(hit) = self.match_protected(&norm_word) {
                return hit;
            }
        }

        if is_light && self.lexicon_set.contains(&norm_word) {
            return norm_word;
        }

        let mut cv = self.transliterator.to_latin(&norm_word);

        // 1. Suffix stripping (up to 2 passes)
        for _ in 0..2 {
            let mut stripped = false;
            for sfx in &self.suffixes {
                if let Some(candidate) = cv.strip_suffix(sfx.cv.as_str()) {
                    if self.can_strip_affix(candidate, sfx, is_light, min_single_len) {
                        cv = self.try_restore_elided_a(candidate, &sfx.cv);
                        stripped = true;
                        break;
                    }
                }
            }
            if !stripped {
                break;
            }
            if let Some(hit) = self.match_protected_cv(&cv) {
                return hit;
            }
            if is_light && self.lexicon_set.contains(&self.transliterator.from_latin(&cv)) {
                break;
            }
        }

        // 2. Prefix stripping (up to 2 passes)
        let skip_prefix =
            is_light && self.lexicon_set.contains(&self.transliterator.from_latin(&cv));
        if is_light && !skip_prefix {
            let am_curr = self.transliterator.from_latin(&cv);
            for prep in ["የ", "በ", "ከ", "ለ"] {
                if let Some(stripped) = am_curr.strip_prefix(prep) {
                    if self.lexicon_set.contains(stripped) {
                        return stripped.to_string();
                    }
                }
            }
        }
        if !skip_prefix {
            for pass in 0..2 {
                let mut stripped = false;
                for pfx in &self.prefixes {
                    if pass == 1 && matches!(pfx.raw.as_str(), "የ" | "በ" | "ከ" | "ለ") {
                        continue;
                    }
                    if let Some(candidate) = cv.strip_prefix(pfx.cv.as_str()) {
                        if let (Some(last_pfx), Some(first_cand)) =
                            (pfx.cv.chars().last(), candidate.chars().next())
                        {
                            if !is_latin_vowel(last_pfx)
                                && is_latin_vowel(first_cand)
                                && !self
                                    .transliterator
                                    .from_latin(&cv)
                                    .starts_with(pfx.raw.as_str())
                            {
                                continue;
                            }
                        }
                        if self.can_strip_affix(candidate, pfx, is_light, min_single_len) {
                            cv = candidate.to_string();
                            stripped = true;
                            break;
                        }
                    }
                }
                if !stripped {
                    break;
                }
                if let Some(hit) = self.match_protected_cv(&cv) {
                    return hit;
                }
                if is_light && self.lexicon_set.contains(&self.transliterator.from_latin(&cv)) {
                    break;
                }
            }
        }

        // 3. Reduplication removal: XaX or frequentative CaCe
        let chars: Vec<char> = cv.chars().collect();
        if chars.len() >= 3 {
            let half = chars.len() / 2;
            if chars.len() % 2 == 1
                && half >= 2
                && chars[half].eq_ignore_ascii_case(&'a')
                && chars[..half]
                    .iter()
                    .zip(chars[half + 1..].iter())
                    .all(|(a, b)| a.eq_ignore_ascii_case(b))
            {
                cv = chars[..half].iter().collect();
            } else if chars.len() >= 6 {
                for i in 2..=(chars.len() - 4) {
                    let c1 = chars[i];
                    let v1 = chars[i + 1];
                    let c2 = chars[i + 2];
                    let v2 = chars[i + 3];
                    if !is_latin_vowel(c1)
                        && v1 == 'a'
                        && c2.eq_ignore_ascii_case(&c1)
                        && v2 == 'e'
                    {
                        let cand: String = chars[..i]
                            .iter()
                            .chain(chars[i + 2..].iter())
                            .collect();
                        if self.transliterator.from_latin(&cand).chars().count() >= 2 {
                            cv = cand;
                        }
                        break;
                    }
                }
            }
        }

        self.transliterator.from_latin(&cv)
    }
}

#[wasm_bindgen]
pub struct WasmStemmer {
    inner: Stemmer,
}

#[wasm_bindgen]
impl WasmStemmer {
    #[wasm_bindgen(constructor)]
    pub fn new(
        prefixes_val: JsValue,
        suffixes_val: JsValue,
        protected_words_val: JsValue,
        felig_map_val: JsValue,
        char_map_val: JsValue,
        suffix_rewrites_val: JsValue,
        extra_cv_suffixes_val: JsValue,
        lexicon_val: JsValue,
        min_single_affix_stem_length_val: JsValue,
    ) -> Result<WasmStemmer, JsValue> {
        let prefixes: Vec<String> = serde_wasm_bindgen::from_value(prefixes_val)?;
        let suffixes: Vec<String> = serde_wasm_bindgen::from_value(suffixes_val)?;
        let protected_words: Vec<String> = serde_wasm_bindgen::from_value(protected_words_val)?;
        let felig_map: HashMap<String, String> = serde_wasm_bindgen::from_value(felig_map_val)?;
        let char_map: Option<HashMap<String, String>> =
            serde_wasm_bindgen::from_value(char_map_val)?;
        let suffix_rewrites: Option<HashMap<String, String>> =
            serde_wasm_bindgen::from_value(suffix_rewrites_val)?;
        let extra_cv_suffixes: Option<Vec<String>> =
            serde_wasm_bindgen::from_value(extra_cv_suffixes_val)?;
        let lexicon: Option<Vec<String>> =
            if lexicon_val.is_undefined() || lexicon_val.is_null() {
                None
            } else {
                serde_wasm_bindgen::from_value(lexicon_val)?
            };
        let min_single_affix_stem_length: Option<usize> =
            if min_single_affix_stem_length_val.is_undefined()
                || min_single_affix_stem_length_val.is_null()
            {
                None
            } else {
                serde_wasm_bindgen::from_value(min_single_affix_stem_length_val)?
            };

        Ok(WasmStemmer {
            inner: Stemmer::with_lexicon(
                prefixes,
                suffixes,
                protected_words,
                felig_map,
                char_map,
                suffix_rewrites,
                extra_cv_suffixes,
                lexicon,
                min_single_affix_stem_length,
            ),
        })
    }

    pub fn stem(&self, word: &str) -> String {
        self.inner.stem(word)
    }

    pub fn stem_with_mode(
        &self,
        word: &str,
        mode: &str,
        min_single_affix_stem_length: Option<usize>,
    ) -> String {
        self.inner
            .stem_with_mode(word, mode, min_single_affix_stem_length)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_normalizer() -> Normalizer {
        let mut char_map = HashMap::new();
        char_map.insert('ሐ', "ሃ".to_string());
        char_map.insert('ኀ', "ሃ".to_string());
        char_map.insert('ሠ', "ሰ".to_string());

        let mut labialized_map = HashMap::new();
        labialized_map.insert('ቷ', "ቱዋ".to_string());
        labialized_map.insert('ሟ', "ሙዋ".to_string());

        Normalizer::with_options(char_map, labialized_map, Some(2), None, true)
    }

    fn test_transliterator() -> Transliterator {
        let mut map = HashMap::new();
        map.insert("ወ".into(), "we".into());
        map.insert("ን".into(), "n".into());
        map.insert("በ".into(), "be".into());
        map.insert("ር".into(), "r".into());
        map.insert("ል".into(), "l".into());
        map.insert("ጅ".into(), "j".into());
        map.insert("ጆ".into(), "jo".into());
        map.insert("ዎ".into(), "wo".into());
        map.insert("ች".into(), "c".into());
        map.insert("ቸ".into(), "ce".into());
        map.insert("ቻ".into(), "ca".into());
        map.insert("ው".into(), "w".into());
        map.insert("አ".into(), "a".into());
        map.insert("ፍ".into(), "f".into());
        map.insert("ሪ".into(), "ri".into());
        map.insert("ካ".into(), "ka".into());
        map.insert("ክ".into(), "k".into());
        map.insert("ሀ".into(), "ha".into());
        map.insert("ሃ".into(), "ha".into());
        map.insert("የ".into(), "ye".into());
        map.insert("ፈ".into(), "fe".into());
        map.insert("ለ".into(), "le".into());
        map.insert("ላ".into(), "la".into());
        map.insert("ገ".into(), "ge".into());

        let mut char_map = HashMap::new();
        char_map.insert("ሀ".into(), "ሃ".into());
        Transliterator::new(map, Some(char_map))
    }

    #[test]
    fn normalizes_homophones_and_labialization() {
        let normalizer = test_normalizer();
        assert_eq!(
            normalizer.normalize("ሐኪም ኀይሉ በልቷል ሟች"),
            "ሃኪም ሃይሉ በልቱዋል ሙዋች"
        );

        let mut cm = HashMap::new();
        cm.insert('ሐ', "ሀ".to_string());
        cm.insert('ፅ', "ጽ".to_string());
        let mut lm = HashMap::new();
        lm.insert('ቷ', "ቱዋ".to_string());
        let opt_in = Normalizer::with_options(cm, lm, Some(3), Some(1), false);
        assert_eq!(opt_in.normalize("መፅሐፍ በልቷል ሰላምምምም"), "መጽሀፍ በልቷል ሰላም");
        assert_eq!(
            opt_in.normalize_with_options("በልቷል", Some(true)),
            "በልቱዋል"
        );
    }

    #[test]
    fn collapses_gemination_to_threshold() {
        let normalizer = test_normalizer();
        assert_eq!(normalizer.normalize("እባክህህህህ በጣምምም"), "እባክህህ በጣምም");
        assert_eq!(normalizer.normalize("ሰላም   ነው"), "ሰላም   ነው");
    }

    #[test]
    fn handles_empty_string_and_zero_threshold() {
        let normalizer = test_normalizer();
        assert_eq!(normalizer.normalize(""), "");

        let no_gem = Normalizer::new(HashMap::new(), HashMap::new(), Some(0));
        assert_eq!(no_gem.normalize("ሰላምምም"), "ሰላምምም");
    }

    #[test]
    fn normalizes_batch_inputs() {
        let normalizer = test_normalizer();
        let inputs = vec!["ሐኪም".to_string(), "".to_string(), "ሟች".to_string()];
        assert_eq!(
            normalizer.normalize_batch(&inputs),
            vec!["ሃኪም", "", "ሙዋች"]
        );
    }

    #[test]
    fn transliterates_bidirectionally_and_prefers_canonical() {
        let tr = test_transliterator();
        assert_eq!(tr.to_latin("ወንበር"), "wenber");
        assert_eq!(tr.from_latin("wenber"), "ወንበር");
        assert_eq!(tr.from_latin("ha"), "ሃ");
        assert_eq!(tr.to_latin("ወንበር። 12"), "wenber። 12");
        assert_eq!(tr.from_latin("wenber። 12"), "ወንበር። 12");
    }

    #[test]
    fn sentence_tokenizer_protects_abbreviations_and_decimals() {
        let tok = SentenceTokenizer::new(
            vec!["።".into(), "?".into(), "!".into(), ".".into()],
            vec!["ዓ.ም.".into(), "ዶ.ር.".into()],
            None,
        );
        let text = "በ2016 ዓ.ም. ነጥቡ 3.14 ነበር። ዶ.ር. አበበ መጡ! ይሰራል?";
        assert_eq!(
            tok.tokenize(text),
            vec![
                "በ2016 ዓ.ም. ነጥቡ 3.14 ነበር",
                "ዶ.ር. አበበ መጡ",
                "ይሰራል"
            ]
        );
        assert_eq!(tok.tokenize("አ.አ. አዲስ አበባ ነው።"), vec!["አ.አ. አዲስ አበባ ነው"]);
        assert!(tok.tokenize("").is_empty());

        let gurage_tok = SentenceTokenizer::new(
            vec!["።".into(), ".".into()],
            vec![],
            Some(vec!["2D80-2DDF".into()]),
        );
        assert_eq!(gurage_tok.tokenize("ⶀ.ⶁ. ሰላም።"), vec!["ⶀ.ⶁ. ሰላም"]);
    }

    #[test]
    fn lexical_analyzer_expands_exceptions_and_strips_punctuation() {
        let mut exceptions = HashMap::new();
        exceptions.insert("ም/ቤት".into(), vec!["ምክር".into(), "ቤት".into()]);
        exceptions.insert("ም/ቤቱ".into(), vec!["ምክር".into(), "ቤቱ".into()]);
        exceptions.insert("ት/ቤት".into(), vec!["ትምህርት".into(), "ቤት".into()]);
        let lex = LexicalAnalyzer::new(exceptions);

        assert_eq!(lex.analyze(""), "");
        assert_eq!(
            lex.analyze("ለም/ቤቱ፣ ሰላም፡ ፼ 2026!").trim(),
            "ለምክር ቤቱ ሰላም"
        );
        assert_eq!(lex.analyze("ት/ቤት-አዲስ።"), "ትምህርት ቤት አዲስ ");
        assert_eq!(lex.analyze("«ሰላም» ምን ሆነ፧ አንድ፨").trim(), "ሰላም ምን ሆነ አንድ");
    }

    #[test]
    fn phase4_boundary_matching_and_double_hulet_neteb() {
        let mut exceptions = HashMap::new();
        exceptions.insert("ት/ቤት".into(), vec!["ትምህርት".into(), "ቤት".into()]);
        exceptions.insert("ዓም".into(), vec!["ዓመተ".into(), "ምህረት".into()]);
        let lex = LexicalAnalyzer::new(exceptions);
        assert_eq!(lex.analyze("ዓምና ዝናብ ዘነበ።").trim(), "ዓምና ዝናብ ዘነበ");
        assert_eq!(lex.analyze("ት/ቤት።").trim(), "ትምህርት ቤት");

        let tok = SentenceTokenizer::new(
            vec!["።".into(), "፧".into(), "፨".into(), "፡፡".into(), "?".into()],
            vec![],
            None,
        );
        assert_eq!(tok.tokenize("ሰላም፡፡ እንዴት ነህ፧"), vec!["ሰላም", "እንዴት ነህ"]);
        assert_eq!(tok.tokenize("ልጁ፡በልቷል።"), vec!["ልጁ፡በልቷል"]);
    }

    #[test]
    fn stemmer_handles_affixes_reduplication_and_protected_vowel_elision() {
        let mut map = HashMap::new();
        map.insert("ል".into(), "l".into());
        map.insert("ጅ".into(), "j".into());
        map.insert("ጆ".into(), "jo".into());
        map.insert("ዎ".into(), "wo".into());
        map.insert("ኦ".into(), "o".into());
        map.insert("ቻ".into(), "ca".into());
        map.insert("ቸ".into(), "ce".into());
        map.insert("ው".into(), "w".into());
        map.insert("ን".into(), "n".into());
        map.insert("አ".into(), "a".into());
        map.insert("ፍ".into(), "f".into());
        map.insert("ሪ".into(), "ri".into());
        map.insert("ካ".into(), "ka".into());
        map.insert("ክ".into(), "k".into());
        map.insert("ች".into(), "c".into());
        map.insert("በ".into(), "be".into());
        map.insert("ፈ".into(), "fe".into());
        map.insert("ላ".into(), "la".into());
        map.insert("ለ".into(), "le".into());
        map.insert("ገ".into(), "ge".into());
        map.insert("ቅ".into(), "q".into());
        map.insert("ጠ".into(), "Xe".into());
        map.insert("ጣ".into(), "Xa".into());
        map.insert("ወ".into(), "we".into());
        map.insert("ጥ".into(), "X".into());

        let stemmer = Stemmer::new(
            vec!["በ".into(), "የ".into()],
            vec!["ኦቻቸውን".into(), "አችን".into(), "ዎች".into()],
            vec!["አፍሪካ".into(), "ኢትዮጵያ".into()],
            map.clone(),
            None,
            None,
            None,
        );

        assert_eq!(stemmer.stem(""), "");
        assert_eq!(stemmer.stem("ልጆቻቸውን"), "ልጅ");
        assert_eq!(stemmer.stem("በአፍሪካችን"), "አፍሪካ");
        assert_eq!(stemmer.stem("ፈላለገ"), "ፈለገ");
        assert_eq!(stemmer.stem("ወጣወጥ"), "ወጥ");
        assert_eq!(stemmer.stem("አፍሪካ"), "አፍሪካ");
        assert_eq!(stemmer.stem("የኢትዮጵያ"), "ኢትዮጵያ");

        // When suffix_rewrites is explicitly empty, "ዎች" does not auto-rewrite to "ኦች"
        let strict_stemmer = Stemmer::new(
            vec![],
            vec!["ዎች".into()],
            vec![],
            map,
            None,
            Some(HashMap::new()),
            Some(vec![]),
        );
        assert_eq!(strict_stemmer.stem("ልጆች"), "ልጆች");
    }

    #[test]
    fn sentence_tokenizer_handles_empty_boundaries_and_whitespace() {
        let no_bounds = SentenceTokenizer::new(vec![], vec![], None);
        assert_eq!(no_bounds.tokenize("አንድ። ሁለት"), vec!["አንድ። ሁለት"]);
        assert!(no_bounds.tokenize("").is_empty());

        let tok = SentenceTokenizer::new(vec!["።".into(), "!".into()], vec![], None);
        assert_eq!(tok.tokenize("   ። !  "), Vec::<String>::new());
    }

    #[test]
    fn transliterator_handles_empty_and_unknown_latin() {
        let tr = test_transliterator();
        assert_eq!(tr.to_latin(""), "");
        assert_eq!(tr.from_latin(""), "");
        // Default passthrough preserves unmapped characters
        assert_eq!(tr.from_latin("xyz"), "xyz");
        assert_eq!(tr.to_latin("ወንበር hello-2016 «፳፫»"), "wenber hello-2016 «፳፫»");
        assert_eq!(
            tr.to_latin_with_mode("ወንበር hello", "strip").unwrap(),
            "wenber "
        );
        assert!(tr.to_latin_with_mode("hello", "error").is_err());
    }

    #[test]
    fn normalizer_handles_empty_maps() {
        let n = Normalizer::new(HashMap::new(), HashMap::new(), None);
        assert_eq!(n.normalize("ሐኪም ሟች"), "ሐኪም ሟች");
    }
}
