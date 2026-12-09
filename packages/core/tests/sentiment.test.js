import fs from "node:fs";
import { resolve } from "node:path";
import { Pipeline } from "../dist/pipeline.js";
import { analyzeSentiment } from "../dist/sentiment.js";

const amPack = JSON.parse(fs.readFileSync(resolve(__dirname, "../../lang-am/am.json"), "utf8"));

const testPack = {
  ...amPack,
  sentiment: {
    model: "am-sentiment-v1",
    lexicon: "am-sentiment-lexicon-v1",
    positive_words: {
      ጥሩ: 1.0,
      መልካም: 1.0,
      ደስ: 1.0,
      ተደሰተ: 1.2,
      ወደደ: 1.0,
      ጠቃሚ: 1.0,
    },
    negative_words: {
      መጥፎ: 1.0,
      ችግር: 1.0,
      አሳዛኝ: 1.0,
    },
    negators: ["አይደለም", "የለም"],
    negation_prefixes: ["አለመ", "አል", "አይ"],
    intensifiers: { በጣም: 1.5, እጅግ: 1.7 },
    neutral_threshold: 0.15,
  },
};

describe("Schema-Driven Sentiment Analyzer", () => {
  const pipeline = new Pipeline(testPack);

  test("classifies positive, negative, and neutral Amharic sentences", () => {
    const pos = analyzeSentiment("ይህ በጣም ጥሩ እና መልካም ዜና ነው።", testPack);
    expect(pos.label).toBe("positive");
    expect(pos.score).toBeGreaterThan(0.5);
    expect(pos.matched.positive.length).toBeGreaterThanOrEqual(2);

    const neg = pipeline.analyzeSentiment("ይህ አሳዛኝ ችግር እና መጥፎ ውጤት ነው።");
    expect(neg.label).toBe("negative");
    expect(neg.score).toBeLessThan(-0.5);
    expect(neg.matched.negative.length).toBeGreaterThanOrEqual(2);

    const neu = pipeline.analyzeSentiment("ዛሬ ወደ ትምህርት ቤት ሄደ።");
    expect(neu.label).toBe("neutral");
    expect(neu.score).toBe(0);
  });

  test("handles trailing SOV negators and morphological negation prefixes", () => {
    const trailingNeg = pipeline.analyzeSentiment("ይህ ጥሩ አይደለም።");
    expect(trailingNeg.label).toBe("negative");
    expect(trailingNeg.matched.negators).toContain("አይደለም");

    const prefixNeg = pipeline.analyzeSentiment("አልወደደም");
    expect(prefixNeg.label).toBe("negative");
    expect(prefixNeg.matched.negators).toContain("አልወደደም");
  });

  test("handles empty input and packs without lexicon gracefully", () => {
    expect(pipeline.analyzeSentiment("")).toEqual({
      label: "neutral",
      score: 0,
      rawScore: 0,
      confidence: 0,
      matched: { positive: [], negative: [], negators: [] },
    });

    const emptyPack = { ...amPack, sentiment: { model: "m", lexicon: "l" } };
    expect(analyzeSentiment("ጥሩ", emptyPack).label).toBe("neutral");
  });

  test("Phase 6: handles SOV negation window, TTL decay, and conjugated negatives", () => {
    expect(pipeline.analyzeSentiment("መልካም ዜና የለም።").label).toBe("negative");
    expect(pipeline.analyzeSentiment("ጥሩ ዜና የለም።").label).toBe("negative");
    expect(pipeline.analyzeSentiment("አልተደሰትኩም።").label).toBe("negative");
    expect(pipeline.analyzeSentiment("አይጠቅምም።").label).toBe("negative");
    expect(pipeline.analyzeSentiment("አልወደድኩም።").label).toBe("negative");

    // Decay: intensifier and negator expire after 2 intervening non-polarity tokens
    const distantIntensifier = pipeline.analyzeSentiment("በጣም ዛሬ ወደ ቤት ጥሩ");
    expect(distantIntensifier.rawScore).toBe(1.0);

    const distantNegator = pipeline.analyzeSentiment("አይደለም ዛሬ ወደ ቤት ጥሩ");
    expect(distantNegator.label).toBe("positive");
  });
});
