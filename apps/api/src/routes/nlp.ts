import {
  felig_transliterate,
  indexDocuments,
  indexQuery,
  lexAnalyze,
  normalize,
  removeStopwords,
  sentenceTokenize,
  sera_transliterate,
  stem,
  weighTerms,
} from "@fidel-tools/core";
import { type Context, Hono } from "hono";
import { z } from "zod";
import { getPack, SUPPORTED_LANGS } from "../lang-registry.js";
import { authenticateApiKey } from "../middleware/auth.js";
import { apiRateLimiter } from "../middleware/rateLimiter.js";
import { logUsage } from "../middleware/usageLogger.js";

const nlpRouter = new Hono();

// Apply auth, rate limiting (before logging so 429s don't amplify DB writes), and usage logging
nlpRouter.use("*", authenticateApiKey);
nlpRouter.use("*", apiRateLimiter);
nlpRouter.use("*", logUsage);

// Schemas with strict payload bounds
const MAX_TEXT_LENGTH = 100_000;
const MAX_DOC_CONTENT_LENGTH = 50_000;
const MAX_INDEX_TOTAL_CHARS = 2_000_000;
const MAX_RECORD_KEYS = 2_000;
const MAX_POSTINGS_PER_TERM = 500;

const commonSchema = z.object({
  text: z.string().min(1).max(MAX_TEXT_LENGTH),
  lang: z.string().max(16).optional().default("am"),
});

const pipelineSchema = z.object({
  text: z.string().min(1).max(MAX_TEXT_LENGTH),
  lang: z.string().max(16).optional().default("am"),
  steps: z
    .array(z.enum(["normalize", "tokenize", "stopwords", "stem"]))
    .min(1)
    .max(10)
    .optional()
    .default(["normalize", "tokenize", "stopwords", "stem"]),
  sequential: z.boolean().optional().default(false),
});

const stemSchema = z.object({
  word: z.string().min(1).max(500).optional(),
  words: z.array(z.string().min(1).max(500)).min(1).max(5_000).optional(),
  lang: z.string().max(16).optional().default("am"),
});

const transliterateSchema = z.object({
  text: z.string().min(1).max(MAX_TEXT_LENGTH),
  direction: z.enum(["am", "en"]).optional().default("am"),
  type: z.enum(["felig", "sera"]).optional().default("felig"),
  lang: z.string().max(16).optional().default("am"),
});

const indexDocumentsSchema = z
  .object({
    docs: z
      .array(
        z.object({
          id: z.string().min(1).max(256),
          content: z.string().max(MAX_DOC_CONTENT_LENGTH),
        }),
      )
      .min(1)
      .max(100),
    lang: z.string().max(16).optional().default("am"),
  })
  .refine(
    (data) => data.docs.reduce((sum, doc) => sum + doc.content.length, 0) <= MAX_INDEX_TOTAL_CHARS,
    { message: "Total document content exceeds maximum allowed size." },
  );

const indexQuerySchema = z.object({
  query: z.string().min(1).max(10_000),
  lang: z.string().max(16).optional().default("am"),
});

const boundedDocWordCount = z
  .record(z.string().min(1).max(256), z.number().nonnegative())
  .refine((rec) => Object.keys(rec).length <= MAX_RECORD_KEYS, {
    message: "Too many entries in corpus_word_count.",
  });

const boundedDocWords = z
  .record(
    z.string().min(1).max(256),
    z
      .array(
        z
          .record(z.string().min(1).max(256), z.number().nonnegative())
          .refine((rec) => Object.keys(rec).length <= 16, {
            message: "Invalid posting entry.",
          }),
      )
      .max(MAX_POSTINGS_PER_TERM),
  )
  .refine((rec) => Object.keys(rec).length <= MAX_RECORD_KEYS, {
    message: "Too many entries in words.",
  });

const boundedQueryWords = z
  .record(z.string().min(1).max(256), z.number().nonnegative())
  .refine((rec) => Object.keys(rec).length <= MAX_RECORD_KEYS, {
    message: "Too many entries in words.",
  });

const docIndexSchema = z.object({
  corpus_size: z.number().int().nonnegative(),
  corpus_word_count: boundedDocWordCount,
  words: boundedDocWords,
});

const queryIndexSchema = z.object({
  corpus_size: z.number().int().nonnegative(),
  corpus_word_count: z.number().nonnegative(),
  words: boundedQueryWords,
});

export const weighTermsSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("doc"),
    index: docIndexSchema,
  }),
  z.object({
    type: z.literal("query"),
    index: queryIndexSchema,
  }),
]);

async function parseAndValidate<T>(c: Context, schema: z.ZodType<T>): Promise<T | null> {
  try {
    const body = await c.req.json();
    const parse = schema.safeParse(body);
    return parse.success ? parse.data : null;
  } catch {
    return null;
  }
}

function handleRouteError(c: Context, err: unknown, fallbackMessage: string) {
  if (err instanceof Error && err.message.includes("is not supported")) {
    return c.json({ error: err.message }, 400);
  }
  console.error(fallbackMessage, err);
  return c.json({ error: "Internal Server Error", message: fallbackMessage }, 500);
}

// 1. Get supported languages metadata
nlpRouter.get("/languages", (c) => {
  return c.json({ supported: SUPPORTED_LANGS, default: "am" }, 200);
});

// 2. Custom execution Pipeline
nlpRouter.post("/pipeline", async (c) => {
  const data = await parseAndValidate(c, pipelineSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { text, lang, steps, sequential } = data;
    const pack = await getPack(lang);

    if (sequential) {
      let current: string | string[] = text;
      for (const step of steps) {
        if (step === "normalize") {
          current = Array.isArray(current)
            ? current.map((w) => normalize(w, pack))
            : normalize(current, pack);
        } else if (step === "tokenize") {
          current = Array.isArray(current)
            ? current.flatMap((w) => w.split(/\s+/).filter(Boolean))
            : current.split(/\s+/).filter(Boolean);
        } else if (step === "stopwords") {
          current = Array.isArray(current)
            ? current.filter((w) => removeStopwords(w, pack).trim().length > 0)
            : removeStopwords(current, pack);
        } else if (step === "stem") {
          current = Array.isArray(current)
            ? current.map((w) => stem(w, pack))
            : current
                .split(/\s+/)
                .filter(Boolean)
                .map((w) => stem(w, pack))
                .join(" ");
        }
      }
      return c.json({ input: text, steps, result: current }, 200);
    }

    const result: {
      input: string;
      lang: string;
      normalized?: string;
      sentences?: string[];
      tokens?: string[];
      stopwordsRemoved?: string;
      stems?: string[];
    } = { input: text, lang };
    let current = text;

    if (steps.includes("normalize")) {
      current = normalize(current, pack);
      result.normalized = current;
    }
    if (steps.includes("tokenize")) {
      result.sentences = sentenceTokenize(current, pack);
      result.tokens = current.split(/\s+/).filter(Boolean);
    }
    if (steps.includes("stopwords")) {
      current = removeStopwords(current, pack);
      result.stopwordsRemoved = current;
    }
    if (steps.includes("stem")) {
      const tokenList = current.split(/\s+/).filter(Boolean);
      result.stems = tokenList.map((w) => stem(w, pack));
    }

    return c.json(result, 200);
  } catch (err) {
    return handleRouteError(c, err, "Pipeline failed");
  }
});

// 3. Normalizer
nlpRouter.post("/normalize", async (c) => {
  const data = await parseAndValidate(c, commonSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { text, lang } = data;
    const pack = await getPack(lang);
    const result = normalize(text, pack);
    return c.json({ input: text, normalized: result, lang }, 200);
  } catch (err) {
    return handleRouteError(c, err, "Normalization failed");
  }
});

// 4. Tokenizer
nlpRouter.post("/tokenize", async (c) => {
  const data = await parseAndValidate(c, commonSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { text, lang } = data;
    const pack = await getPack(lang);
    const sentences = sentenceTokenize(text, pack);
    const words = text.split(/\s+/).filter(Boolean);
    return c.json({ input: text, sentences, words, lang }, 200);
  } catch (err) {
    return handleRouteError(c, err, "Tokenization failed");
  }
});

// 5. Remove Stopwords
nlpRouter.post("/remove-stopwords", async (c) => {
  const data = await parseAndValidate(c, commonSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { text, lang } = data;
    const pack = await getPack(lang);
    const result = removeStopwords(text, pack);
    return c.json({ input: text, result, lang }, 200);
  } catch (err) {
    return handleRouteError(c, err, "Stopword removal failed");
  }
});

// 6. Morphological Stemmer
nlpRouter.post("/stem", async (c) => {
  const data = await parseAndValidate(c, stemSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { word, words, lang } = data;
    const pack = await getPack(lang);

    if (word) {
      const stemmed = stem(word, pack);
      return c.json({ input: word, stem: stemmed, lang }, 200);
    }
    if (Array.isArray(words)) {
      const stems = words.map((w) => ({
        word: w,
        stem: stem(w, pack),
      }));
      return c.json({ stems, lang }, 200);
    }
    return c.json({ error: "Missing 'word' string or 'words' array in request body" }, 400);
  } catch (err) {
    return handleRouteError(c, err, "Stemming failed");
  }
});

// 7. Transliteration (Felig / SERA)
nlpRouter.post("/transliterate", async (c) => {
  const data = await parseAndValidate(c, transliterateSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { text, direction, type, lang } = data;
    const pack = await getPack(lang);
    const result =
      type === "sera"
        ? sera_transliterate(text, direction, pack)
        : felig_transliterate(text, direction, pack);

    return c.json({ input: text, direction, type, result, lang }, 200);
  } catch (err) {
    return handleRouteError(c, err, "Transliteration failed");
  }
});

// 8. Lexical Analyzer
nlpRouter.post("/lexical-analyze", async (c) => {
  const data = await parseAndValidate(c, commonSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { text, lang } = data;
    const pack = await getPack(lang);
    const result = lexAnalyze(text, pack);
    return c.json({ input: text, result, lang }, 200);
  } catch (err) {
    return handleRouteError(c, err, "Lexical analysis failed");
  }
});

// 9. Document Indexer
nlpRouter.post("/index-documents", async (c) => {
  const data = await parseAndValidate(c, indexDocumentsSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { docs, lang } = data;
    const pack = await getPack(lang);
    const index = indexDocuments(docs, pack);
    return c.json({ index, lang }, 200);
  } catch (err) {
    return handleRouteError(c, err, "Document indexing failed");
  }
});

// 10. Query Indexer
nlpRouter.post("/index-query", async (c) => {
  const data = await parseAndValidate(c, indexQuerySchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const { query, lang } = data;
    const pack = await getPack(lang);
    const index = indexQuery(query, pack);
    return c.json({ index, lang }, 200);
  } catch (err) {
    return handleRouteError(c, err, "Query indexing failed");
  }
});

// 11. Term Weighter
nlpRouter.post("/weigh-terms", async (c) => {
  const data = await parseAndValidate(c, weighTermsSchema);
  if (!data) {
    return c.json({ error: "Invalid request parameters" }, 400);
  }

  try {
    const weights = weighTerms(data.index, data.type);
    return c.json({ weights }, 200);
  } catch (err) {
    return handleRouteError(c, err, "Term weighting failed");
  }
});

export default nlpRouter;
