use crate::{
    LexicalAnalyzer as CoreLexicalAnalyzer, Normalizer as CoreNormalizer,
    SentenceTokenizer as CoreSentenceTokenizer, Stemmer as CoreStemmer,
    Transliterator as CoreTransliterator,
};
use pyo3::prelude::*;
use std::collections::HashMap;

#[pyclass]
pub struct PyNormalizer {
    inner: CoreNormalizer,
}

#[pymethods]
impl PyNormalizer {
    #[new]
    #[pyo3(signature = (char_map, labialized_map, gemination_threshold=None, expand_labialized=None, gemination_collapse_to=None))]
    pub fn new(
        char_map: HashMap<String, String>,
        labialized_map: HashMap<String, String>,
        gemination_threshold: Option<usize>,
        expand_labialized: Option<bool>,
        gemination_collapse_to: Option<usize>,
    ) -> Self {
        let mut rust_char_map = HashMap::new();
        for (k, v) in char_map {
            if let (Some(kc), Some(vc)) = (k.chars().next(), v.chars().next()) {
                rust_char_map.insert(kc, vc);
            }
        }

        let mut rust_labialized_map = HashMap::new();
        for (k, v) in labialized_map {
            if let Some(kc) = k.chars().next() {
                rust_labialized_map.insert(kc, v);
            }
        }

        PyNormalizer {
            inner: CoreNormalizer::with_options(
                rust_char_map,
                rust_labialized_map,
                gemination_threshold,
                gemination_collapse_to,
                expand_labialized.unwrap_or(false),
            ),
        }
    }

    #[pyo3(signature = (text, expand_labialized=None))]
    pub fn normalize(&self, text: &str, expand_labialized: Option<bool>) -> String {
        self.inner.normalize_with_options(text, expand_labialized)
    }

    pub fn normalize_batch(&self, texts: Vec<String>) -> Vec<String> {
        self.inner.normalize_batch(&texts)
    }
}

#[pyclass]
pub struct PyTransliterator {
    inner: CoreTransliterator,
}

#[pymethods]
impl PyTransliterator {
    #[new]
    #[pyo3(signature = (lookup_map, char_map=None))]
    pub fn new(
        lookup_map: HashMap<String, String>,
        char_map: Option<HashMap<String, String>>,
    ) -> Self {
        PyTransliterator {
            inner: CoreTransliterator::new(lookup_map, char_map),
        }
    }

    pub fn to_latin(&self, text: &str) -> String {
        self.inner.to_latin(text)
    }

    pub fn from_latin(&self, text: &str) -> String {
        self.inner.from_latin(text)
    }

    pub fn to_latin_with_mode(&self, text: &str, mode: &str) -> PyResult<String> {
        self.inner
            .to_latin_with_mode(text, mode)
            .map_err(pyo3::exceptions::PyValueError::new_err)
    }

    pub fn from_latin_with_mode(&self, text: &str, mode: &str) -> PyResult<String> {
        self.inner
            .from_latin_with_mode(text, mode)
            .map_err(pyo3::exceptions::PyValueError::new_err)
    }
}

#[pyclass]
pub struct PySentenceTokenizer {
    inner: CoreSentenceTokenizer,
}

#[pymethods]
impl PySentenceTokenizer {
    #[new]
    #[pyo3(signature = (sentence_boundaries, exception_keys, unicode_ranges=None))]
    pub fn new(
        sentence_boundaries: Vec<String>,
        exception_keys: Vec<String>,
        unicode_ranges: Option<Vec<String>>,
    ) -> Self {
        PySentenceTokenizer {
            inner: CoreSentenceTokenizer::new(sentence_boundaries, exception_keys, unicode_ranges),
        }
    }

    pub fn tokenize(&self, text: &str) -> Vec<String> {
        self.inner.tokenize(text)
    }
}

#[pyclass]
pub struct PyLexicalAnalyzer {
    inner: CoreLexicalAnalyzer,
}

#[pymethods]
impl PyLexicalAnalyzer {
    #[new]
    pub fn new(exceptions: HashMap<String, Vec<String>>) -> Self {
        PyLexicalAnalyzer {
            inner: CoreLexicalAnalyzer::new(exceptions),
        }
    }

    pub fn analyze(&self, corpus: &str) -> String {
        self.inner.analyze(corpus)
    }
}

#[pyclass]
pub struct PyStemmer {
    inner: CoreStemmer,
}

#[pymethods]
impl PyStemmer {
    #[new]
    #[pyo3(signature = (prefixes, suffixes, protected_words, felig_map, char_map=None, suffix_rewrites=None, extra_cv_suffixes=None, lexicon=None, min_single_affix_stem_length=None))]
    pub fn new(
        prefixes: Vec<String>,
        suffixes: Vec<String>,
        protected_words: Vec<String>,
        felig_map: HashMap<String, String>,
        char_map: Option<HashMap<String, String>>,
        suffix_rewrites: Option<HashMap<String, String>>,
        extra_cv_suffixes: Option<Vec<String>>,
        lexicon: Option<Vec<String>>,
        min_single_affix_stem_length: Option<usize>,
    ) -> Self {
        PyStemmer {
            inner: CoreStemmer::with_lexicon(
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
        }
    }

    #[pyo3(signature = (word, mode="light", min_single_affix_stem_length=None))]
    pub fn stem(
        &self,
        word: &str,
        mode: &str,
        min_single_affix_stem_length: Option<usize>,
    ) -> String {
        self.inner
            .stem_with_mode(word, mode, min_single_affix_stem_length)
    }
}

#[pymodule]
fn fidel_tools_core_native(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_class::<PyNormalizer>()?;
    m.add_class::<PyTransliterator>()?;
    m.add_class::<PySentenceTokenizer>()?;
    m.add_class::<PyLexicalAnalyzer>()?;
    m.add_class::<PyStemmer>()?;
    Ok(())
}
