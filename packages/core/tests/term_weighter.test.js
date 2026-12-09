import { weighTerms } from "../dist/term_weighter.js";

describe("Term Weighter", () => {
  test("computes TF-IDF for document index and handles zero word counts safely", () => {
    const docIndex = {
      corpus_size: 2,
      corpus_word_count: { doc1: 4, doc2: 0 },
      words: {
        ልጅ: [{ doc1: 2 }],
        ቤት: [{ doc1: 1 }, { doc2: 1 }],
      },
    };

    const weights = weighTerms(docIndex, "doc");
    // Smoothed IDF: ln((N + 1) / (df + 1)) + 1
    // idf("ልጅ") = ln(3/2) + 1, tf = 2/4 = 0.5
    const expectedLij = (Math.log(3 / 2) + 1) * 0.5;
    expect(weights["ልጅ"][0].doc1).toBeCloseTo(expectedLij, 10);
    // idf("ቤት") = ln(3/3) + 1 = 1 > 0 even when df === N; doc2 has 0 word count -> 0
    expect(weights["ቤት"]).toEqual([{ doc1: 0.25 }, { doc2: 0 }]);
  });

  test("computes TF weights for query index and guards zero word count", () => {
    const queryIndex = {
      corpus_size: 1,
      corpus_word_count: 2,
      words: { ልጅ: 1, ቤት: 1 },
    };
    expect(weighTerms(queryIndex, "query")).toEqual({ ልጅ: 0.5, ቤት: 0.5 });

    const emptyQueryIndex = {
      corpus_size: 1,
      corpus_word_count: 0,
      words: { ልጅ: 1 },
    };
    expect(weighTerms(emptyQueryIndex, "query")).toEqual({ ልጅ: 0 });
  });

  test("handles zero corpus_size and empty postings safely", () => {
    expect(
      weighTerms({ corpus_size: 0, corpus_word_count: {}, words: { ልጅ: [{ doc1: 1 }] } }, "doc"),
    ).toEqual({});
    expect(
      weighTerms({ corpus_size: 2, corpus_word_count: { doc1: 2 }, words: { ልጅ: [] } }, "doc"),
    ).toEqual({});
  });
});
