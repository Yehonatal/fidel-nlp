import argparse
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "packages", "py-fidel-tools"))

import fidel_tools as ft  # noqa: E402

with open(os.path.join(ROOT, "packages", "lang-am", "am.json"), encoding="utf-8") as f:
    am_pack = json.load(f)

pipeline = ft.Pipeline(am_pack)
assert pipeline.is_native_enabled is True, "Python PyO3 native engine must be active"

SUITES = [
    "normalize",
    "transliterate",
    "stem",
    "lex_analyze",
    "stopwords",
    "tokenize",
    "numbers",
    "sentiment",
]


def run_case(c: dict, use_native: bool):
    fn = c["fn"]
    if fn == "normalize":
        expand_lab = (c.get("options") or {}).get("expandLabialized")
        got = (
            pipeline.normalize(c["input"], expand_lab)
            if use_native
            else ft.normalize(c["input"], am_pack, expand_lab)
        )
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "transliterate_roundtrip":
        scheme = c.get("scheme", "felig")
        if use_native:
            to_lat = pipeline.sera_transliterate if scheme == "sera" else pipeline.felig_transliterate
            lat = to_lat(c["input"], "am")
            back = to_lat(lat, "en")
        else:
            to_lat = ft.sera_transliterate if scheme == "sera" else ft.felig_transliterate
            lat = to_lat(c["input"], "am", am_pack)
            back = to_lat(lat, "en", am_pack)
        assert lat == c["expected_latin"], f"lat {lat!r} != {c['expected_latin']!r}"
        assert back == c["expected_roundtrip"], f"back {back!r} != {c['expected_roundtrip']!r}"
    elif fn == "transliterate_to_latin":
        scheme = c.get("scheme", "felig")
        if use_native:
            fn_tr = pipeline.sera_transliterate if scheme == "sera" else pipeline.felig_transliterate
            got = fn_tr(c["input"], "am")
        else:
            fn_tr = ft.sera_transliterate if scheme == "sera" else ft.felig_transliterate
            got = fn_tr(c["input"], "am", am_pack)
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "transliterate_from_latin":
        scheme = c.get("scheme", "felig")
        if use_native:
            fn_tr = pipeline.sera_transliterate if scheme == "sera" else pipeline.felig_transliterate
            got = fn_tr(c["input"], "en")
        else:
            fn_tr = ft.sera_transliterate if scheme == "sera" else ft.felig_transliterate
            got = fn_tr(c["input"], "en", am_pack)
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "stem":
        got = pipeline.stem(c["input"]) if use_native else ft.stem(c["input"], am_pack)
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "lex_analyze":
        got = (pipeline.lex_analyze(c["input"]) if use_native else ft.lex_analyze(c["input"], am_pack)).strip()
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "remove_stopwords_tokens":
        out = pipeline.remove_stopwords(c["input"]) if use_native else ft.remove_stopwords(c["input"], am_pack)
        tokens = pipeline.word_tokenize(out) if use_native else ft.word_tokenize(out, am_pack)
        for keep in c["must_keep"]:
            assert keep in tokens, f"Expected {keep!r} in {tokens!r}"
        for drop in c["must_drop"]:
            assert drop not in tokens, f"Did not expect {drop!r} in {tokens!r}"
    elif fn == "word_tokenize":
        got = pipeline.word_tokenize(c["input"]) if use_native else ft.word_tokenize(c["input"], am_pack)
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "sentence_tokenize":
        got = pipeline.sentence_tokenize(c["input"]) if use_native else ft.sentence_tokenize(c["input"], am_pack)
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "ethiopic_to_arabic":
        got = (
            pipeline.ethiopic_to_arabic_number(c["input"])
            if use_native
            else ft.ethiopic_to_arabic_number(c["input"], am_pack)
        )
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "convert_numbers":
        got = pipeline.convert_numbers(c["input"]) if use_native else ft.convert_numbers(c["input"], am_pack)
        assert got == c["expected"], f"{got!r} != {c['expected']!r}"
    elif fn == "analyze_sentiment":
        res = pipeline.analyze_sentiment(c["input"]) if use_native else ft.analyze_sentiment(c["input"], am_pack)
        assert res["label"] == c["expected_label"], f"{res['label']!r} != {c['expected_label']!r}"
    else:
        raise ValueError(f"Unknown fn: {fn}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--suite", default=None)
    parser.add_argument("--report-only", action="store_true")
    args = parser.parse_args()

    total_passed = 0
    total_failed = 0

    for mode_label, use_native in [("PY-PURE", False), ("PY-NATIVE", True)]:
        mode_passed = 0
        mode_failed = 0
        for suite in SUITES:
            if args.suite and suite != args.suite:
                continue
            path = os.path.join(os.path.dirname(__file__), f"{suite}.json")
            with open(path, encoding="utf-8") as f:
                cases = json.load(f)
            passed = 0
            failed = 0
            for c in cases:
                try:
                    run_case(c, use_native)
                    passed += 1
                except AssertionError as e:
                    failed += 1
                    print(f"  [FAIL][{mode_label}][{suite}] {c['input']} — {c.get('note', '')}")
                    print(f"    {e}")
            mode_passed += passed
            mode_failed += failed
            print(f"[{mode_label}] {suite}: {passed}/{len(cases)} passed ({failed} failed)")
        print(f"[{mode_label}] SUBTOTAL: {mode_passed} passed, {mode_failed} failed\n")
        total_passed += mode_passed
        total_failed += mode_failed

    print(f"[PYTHON ALL] TOTAL: {total_passed} passed, {total_failed} failed")
    if total_failed > 0 and not args.report_only:
        sys.exit(1)


if __name__ == "__main__":
    main()
