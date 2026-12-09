# fidel-tools

<p align="center">
  Python SDK for <strong>Fidel NLP</strong> (by Fidel Tools) — Amharic language preprocessing toolkit.
</p>

<p align="center">
  <a href="https://fidel-nlp.vercel.app/"><img src="https://img.shields.io/badge/docs-fidel--nlp-black.svg" alt="Docs" /></a>
  <a href="https://github.com/Yehonatal/fidel-nlp/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <a href="https://pypi.org/project/fidel-tools/"><img src="https://img.shields.io/pypi/v/fidel-tools" alt="PyPI Version" /></a>
</p>

---

## Overview

`fidel-tools` is the Python package for the Fidel NLP (by Fidel Tools) suite. It wraps the native Rust library (`core-native`) via maturin PyO3 bindings (`PyNormalizer`, `PyTransliterator`, `PySentenceTokenizer`, `PyLexicalAnalyzer`, and `PyStemmer`) with transparent pure-Python fallbacks. It provides symmetrical `snake_case` and `camelCase` APIs plus a spaCy tokenizer wrapper.

---

## Features

- **Full Native Rust Core (PyO3)**: Fast native implementations for normalization (`normalize`, `normalize_batch`), transliteration, sentence tokenization, lexical analysis, and light stemming (~106,400 ops/s on medium paragraphs, 2.54x vs JS).
- **Word Tokenization & Ethiopic Numerals**: `word_tokenize` (abbreviation-aware, hulet neteb `፡` support) and `convert_numbers` / `ethiopic_to_arabic_number` (`፲፱፻፹፯` -> `1987`).
- **Pythonic & JS Symmetrical APIs**: Exposes both `snake_case` and `camelCase` methods on `Pipeline`, plus `Pipeline.process(...)` and `is_native_enabled`.
- **spaCy Integration**: Drop-in `get_spacy_tokenizer(nlp, pipeline)` for `spacy.blank("am")`.
- **Sentiment Analysis (Experimental)**: Lexicon-based, negation-aware sentiment scoring (`analyze_sentiment`). Experimental — not yet benchmarked on a large annotated corpus.
- **Indexing & Term Weighting**: Normalized document/query indexing and guarded TF-IDF weighting.

---

## Installation

```bash
pip install fidel-tools
```

---

## Quick Start

### Basic Pipeline Usage

```python
import fidel_tools as fidel

am_pack = fidel.get_amharic_pack()
nlp = fidel.Pipeline(am_pack)

normalized = nlp.normalize("ሐኪም ኀይሉ በልቷልልል!")
tokens = nlp.word_tokenize("በ2016 ዓ.ም. ት/ቤት ሄዱ።")
arabic = nlp.convert_numbers("በ፲፱፻፹፯ ዓ.ም. ፪፼ ብር")
cleaned = nlp.remove_stopwords("ያወጣውን የተጨማሪ እሴት")
stemmed = nlp.stem("ልጆቻቸውን")

print(normalized)  # "ሃኪም ሃይሉ በልቱዋልል!"
print(stemmed)     # "ልጅ"
```

### spaCy Tokenizer Integration

```python
import spacy
from fidel_tools import Pipeline, get_spacy_tokenizer, get_amharic_pack

nlp = spacy.blank("am")
pipeline = Pipeline(get_amharic_pack())
nlp.tokenizer = get_spacy_tokenizer(nlp, pipeline)

doc = nlp("ይህ የመጀመሪያው ዓረፍተ ነገር ነው።")
print([token.text for token in doc])
```

---

## API Reference

### `Pipeline` Methods
Supports both `snake_case` and `camelCase` signatures:

- `is_native_enabled` (`isNativeEnabled`): Whether PyO3 Rust extensions are loaded.
- `normalize(text: str) -> str` / `normalize_batch(texts: list[str]) -> list[str]`
- `sentence_tokenize(text: str) -> list[str]`
- `word_tokenize(text: str) -> list[str]`
- `convert_numbers(text: str) -> str`
- `analyze_sentiment(text: str) -> dict` *(Experimental)*
- `stem(word: str) -> str`
- `remove_stopwords(corpus: str) -> str`
- `lex_analyze(corpus: str) -> str`
- `felig_transliterate(word: str, lang: str) -> str` / `sera_transliterate(word: str, lang: str) -> str`
- `process(text: str, *, normalize=True, convert_numbers=False, remove_stopwords=True, stem_words=True) -> dict`
- `index_documents(docs: list) -> dict` / `index_query(query: str) -> dict` / `weigh_terms(index: dict, type_of_index: str) -> dict`

---

## License

Part of [Fidel NLP](https://fidel-nlp.vercel.app/) by Fidel Tools ([GitHub](https://github.com/Yehonatal/fidel-nlp)). Licensed under the [MIT License](https://github.com/Yehonatal/fidel-nlp/blob/main/LICENSE).
