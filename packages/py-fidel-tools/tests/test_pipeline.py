import pytest
from fidel_tools import (
    Pipeline,
    analyze_sentiment,
    convert_numbers,
    ethiopic_to_arabic_number,
    felig_transliterate,
    get_amharic_pack,
    index_documents,
    index_query,
    lex_analyze,
    normalize,
    remove_stopwords,
    sentence_tokenize,
    sera_transliterate,
    stem,
    weigh_terms,
    word_tokenize,
)

@pytest.fixture
def am_pack():
    return get_amharic_pack()

@pytest.fixture
def pipeline(am_pack):
    return Pipeline(am_pack)

def test_has_native(pipeline):
    from fidel_tools import _HAS_NATIVE
    assert isinstance(_HAS_NATIVE, bool)
    assert pipeline.is_native_enabled == _HAS_NATIVE

def test_normalization_char_map(am_pack, pipeline):
    input_text = "ሐኪም ኀይሉ መፅሐፍ ኣዲስ ኸረ"
    expected = "ሀኪም ሀይሉ መጽሀፍ አዲስ ኸረ"
    assert normalize(input_text, am_pack) == expected
    assert pipeline.normalize(input_text) == expected

def test_normalization_labialized(am_pack, pipeline):
    input_text = "በልቷል ሟች ቋንቋ"
    assert normalize(input_text, am_pack) == "በልቷል ሟች ቋንቋ"
    assert pipeline.normalize(input_text) == "በልቷል ሟች ቋንቋ"
    assert normalize("በልቷል ሟች ጓደኛ", am_pack, expand_labialized=True) == "በልቱዋል ሙዋች ጉዋደኛ"
    assert pipeline.normalize("በልቷል ሟች", expand_labialized=True) == "በልቱዋል ሙዋች"

def test_normalization_gemination(am_pack, pipeline):
    input_text = "እባክህህህህ በጣምምምምም አበበ"
    expected = "እባክህ በጣም አበበ"
    assert normalize(input_text, am_pack) == expected
    assert pipeline.normalize(input_text) == expected
    assert normalize(expected, am_pack) == expected

def test_normalize_batch(am_pack, pipeline):
    batch = ["ሐኪም ኀይሉ", "በልቷል", "", "እባክህህህህ"]
    assert pipeline.normalize_batch(batch) == [normalize(t, am_pack) for t in batch]
    assert pipeline.normalize_batch([]) == []

def test_sentence_tokenization(am_pack, pipeline):
    input_text = "ይህ የመጀመሪያው ዓረፍተ ነገር ነው። ሁለተኛው ደግሞ ይከተላል፡ ሦስተኛውም አለ!"
    expected = [
        "ይህ የመጀመሪያው ዓረፍተ ነገር ነው",
        "ሁለተኛው ደግሞ ይከተላል፡ ሦስተኛውም አለ",
    ]
    assert sentence_tokenize(input_text, am_pack) == expected
    assert pipeline.sentence_tokenize(input_text) == expected
    assert pipeline.sentenceTokenize(input_text) == expected

    abbr_text = "በ 2015 ዓ.ም ዋጋው 3.14 ነበር። አ.አ. ትልቅ ከተማ ናት።"
    expected_abbr = [
        "በ 2015 ዓ.ም ዋጋው 3.14 ነበር",
        "አ.አ. ትልቅ ከተማ ናት",
    ]
    assert sentence_tokenize(abbr_text, am_pack) == expected_abbr
    assert pipeline.sentence_tokenize(abbr_text) == expected_abbr

def test_word_tokenization(am_pack, pipeline):
    text = "በ2016 ዓ.ም. ት/ቤት፡ ወ/ሮ አበበች 3.14 አመጡ።"
    expected = ["በ2016", "ዓ.ም.", "ት/ቤት", "ወ/ሮ", "አበበች", "3.14", "አመጡ"]
    assert word_tokenize(text, am_pack) == expected
    assert pipeline.word_tokenize(text) == expected

def test_number_conversion(am_pack, pipeline):
    assert ethiopic_to_arabic_number("፲፱፻፹፯", am_pack) == 1987
    assert ethiopic_to_arabic_number("፪፼", am_pack) == 20000
    assert ethiopic_to_arabic_number("፩፼፼", am_pack) == 100000000
    assert ethiopic_to_arabic_number("፪፼፼", am_pack) == 200000000
    assert ethiopic_to_arabic_number("፼፼", am_pack) == 100000000
    assert ethiopic_to_arabic_number("፩፼፼፫፻", am_pack) == 100000300
    assert ethiopic_to_arabic_number("ሰላም", am_pack) is None
    text = "በ፲፱፻፹፯ ዓ.ም. ፳፫ ሰዎች እና ፪፼ ብር።"
    expected = "በ1987 ዓ.ም. 23 ሰዎች እና 20000 ብር።"
    assert convert_numbers(text, am_pack) == expected
    assert pipeline.convert_numbers(text) == expected

def test_stemming_and_native_parity(am_pack, pipeline):
    for word, expected in [
        ("ልጆቻቸውን", "ልጅ"),
        ("በበላኝ", "በላ"),
        ("በአፍሪካችን", "አፍሪካ"),
        ("ከኢትዮጵያችን", "ኢትዮጵያ"),
        ("ኢትዮጵያቸው", "ኢትዮጵያ"),
        ("አዲስ", "አዲስ"),
        ("ከተማችን", "ከተማ"),
        ("ትሄዳለች", "ሄድ"),
        ("ተስተካከለ", "ስተከለ"),
    ]:
        assert stem(word, am_pack) == expected
        assert pipeline.stem(word) == expected
    assert stem("ጊዜ", am_pack, mode="light") == "ጊዜ"
    assert stem("ጊዜ", am_pack, mode="aggressive") == "ጊዝ"

def test_transliteration_round_trip(am_pack, pipeline):
    assert felig_transliterate("ወንበር", "am", am_pack) == "wenber"
    assert felig_transliterate("wenber", "en", am_pack) == "ወንበር"
    assert pipeline.feligTransliterate("ልጆቻቸውን", "am") == "ljocacewn"
    assert pipeline.feligTransliterate("ljocacewn", "en") == "ልጆቻቸውን"
    assert pipeline.sera_transliterate("ወንበር", "am") == sera_transliterate("ወንበር", "am", am_pack)

    # Phase 1: fixed felig mappings + unmapped passthrough/strip/error
    assert felig_transliterate("ሃኪም", "am", am_pack) == "hakim"
    assert felig_transliterate("ዓለም", "am", am_pack) == "alem"
    assert felig_transliterate("alem", "en", am_pack) == "አለም"
    assert felig_transliterate("ዕድሜ", "am", am_pack) == "IdmE"
    assert felig_transliterate("ሰላም hello-world «2016» ፳፫", "am", am_pack) == "selam hello-world «2016» ፳፫"
    assert felig_transliterate("ሰላም hello", "am", am_pack, on_unmapped="strip") == "selam "
    with pytest.raises(ValueError):
        felig_transliterate("hello", "am", am_pack, on_unmapped="error")

def test_stopwords_removal(am_pack, pipeline):
    res = remove_stopwords("ይህ ሞባይል እና ኮምፒዩተር", am_pack)
    assert "እና" not in res
    assert "ይህ" not in res
    assert "ኮምፒዩተር" in res

    res_pipeline = pipeline.removeStopwords("ይህ ሞባይል እና ኮምፒዩተር")
    assert "እና" not in res_pipeline

    # Phase 5: no orphaned affixes, content words preserved, homophone agreement
    assert word_tokenize(remove_stopwords("የተጨማሪ እሴት ለተማሪዎች የመንግስት", am_pack), am_pack) == [
        "የተጨማሪ",
        "እሴት",
        "ለተማሪዎች",
        "የመንግስት",
    ]
    assert word_tokenize(remove_stopwords("ከእነዚህ ጋር ሀገር ህዝብ ልጅ ሰው ጥሩ መልካም", am_pack), am_pack) == [
        "ሀገር",
        "ህዝብ",
        "ልጅ",
        "ሰው",
        "ጥሩ",
        "መልካም",
    ]
    assert word_tokenize(remove_stopwords("ሥለዚህ ጉዳይ", am_pack), am_pack) == ["ጉዳይ"]
    assert pipeline.process("ሥለዚህ ጉዳይ")["filtered_tokens"] == ["ጉዳይ"]

def test_lex_analyze(am_pack, pipeline):
    input_text = "ሰላም ፣ እንዴት ነህ 123?"
    res = pipeline.lexAnalyze(input_text)
    assert "123" not in res
    assert "፣" not in res
    assert res.strip() == "ሰላም እንዴት ነህ"
    assert res == lex_analyze(input_text, am_pack)

    # Phase 4: token-boundary exceptions and new punctuation
    assert lex_analyze("ዓምና ዝናብ ዘነበ።", am_pack).strip() == "ዓምና ዝናብ ዘነበ"
    assert pipeline.lex_analyze("«ሰላም» ምን ሆነ፧ አንድ፨").strip() == "ሰላም ምን ሆነ አንድ"
    assert word_tokenize("«ሰላም»፣ እንዴት ነህ፧", am_pack) == ["ሰላም", "እንዴት", "ነህ"]
    assert sentence_tokenize("ሰላም፡፡ እንዴት ነህ፧", am_pack) == ["ሰላም", "እንዴት ነህ"]
    assert pipeline.sentence_tokenize("ሰላም፡፡ አንድ፨ ሁለት።") == ["ሰላም", "አንድ", "ሁለት"]

def test_process_and_indexing(am_pack, pipeline):
    res = pipeline.process("ሐኪም ኀይሉ እና ፳፫ ልጆቻቸውን", convert_numbers=True)
    assert res["normalized"] == "ሀኪም ሀይሉ እና 23 ልጆቻቸውን"
    assert "ልጅ" in res["stems"]

    docs = [
        {"id": "doc1", "content": "ሐኪም ኀይሉ መጽሐፍ"},
        {"id": "doc2", "content": "ሃኪም መጽሃፍ በጋራ"},
    ]
    doc_index = pipeline.indexDocuments(docs)
    assert doc_index["corpus_size"] == 2
    assert "መጽሀፍ" in doc_index["words"]
    assert len(doc_index["words"]["ሀኪም"]) == 2

    weights = pipeline.weighTerms(doc_index, "doc")
    assert isinstance(weights, dict)
    # Smoothed IDF: ln((2 + 1) / (2 + 1)) + 1 = 1.0 > 0 even when df == N
    assert weights["ሀኪም"][0]["doc1"] == pytest.approx(1.0 * (1 / 3))

def test_pack_driven_ranges_and_disabled_amharic_rules(am_pack):
    custom_pack = {
        **am_pack,
        "meta": {**am_pack["meta"], "unicode_ranges": ["1200-137F", "2D80-2DDF"]},
        "stopwords": ["ⶀ"],
        "stopword_affixes": {"prefixes": [], "suffixes": []},
        "stemmer": {
            **am_pack["stemmer"],
            "suffixes": ["ዎች"],
            "suffix_rewrites": {},
            "extra_cv_suffixes": [],
        },
    }
    assert remove_stopwords("ⶀ ሰላም", custom_pack) == " ሰላም"
    custom_pipeline = Pipeline(custom_pack)
    assert custom_pipeline.sentence_tokenize("ⶀ.ⶁ. ሰላም።") == ["ⶀ.ⶁ. ሰላም"]
    assert custom_pipeline.stem("ልጆች") == "ልጆች"
    assert stem("ልጆች", custom_pack) == "ልጆች"


def test_sentiment_analysis(am_pack, pipeline):
    pos = pipeline.analyze_sentiment("ይህ በጣም ጥሩ እና መልካም ዜና ነው።")
    assert pos["label"] == "positive"
    assert pos["score"] > 0.5

    neg = analyze_sentiment("ይህ አሳዛኝ ችግር እና መጥፎ ውጤት ነው።", am_pack)
    assert neg["label"] == "negative"
    assert neg["score"] < -0.5

    negated = pipeline.analyze_sentiment("ይህ ጥሩ አይደለም።")
    assert negated["label"] == "negative"

    prefix_neg = pipeline.analyze_sentiment("አልወደደም")
    assert prefix_neg["label"] == "negative"

    neu = pipeline.analyze_sentiment("ዛሬ ወደ ትምህርት ቤት ሄደ።")
    assert neu["label"] == "neutral"

    # Phase 6: negation window, decay, and conjugated negatives
    assert pipeline.analyze_sentiment("መልካም ዜና የለም።")["label"] == "negative"
    assert pipeline.analyze_sentiment("አልተደሰትኩም።")["label"] == "negative"
    assert pipeline.analyze_sentiment("አይጠቅምም።")["label"] == "negative"
    assert pipeline.analyze_sentiment("በጣም ዛሬ ወደ ቤት ጥሩ")["raw_score"] == 1.0
    assert pipeline.analyze_sentiment("አይደለም ዛሬ ወደ ቤት ጥሩ")["label"] == "positive"


def test_spacy_tokenizer_wrapper(pipeline):
    try:
        import spacy
        from fidel_tools.spacy_tokenizer import get_spacy_tokenizer
        nlp = spacy.blank("am")
        nlp.tokenizer = get_spacy_tokenizer(nlp, pipeline)
        doc = nlp("ይህ የመጀመሪያው ዓረፍተ ነገር ነው።")
        assert len(doc) > 0
    except ImportError:
        pytest.skip("spaCy is not installed, skipping spaCy integration test.")
