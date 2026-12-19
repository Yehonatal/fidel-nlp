import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { indexDocuments, indexQuery } from "../packages/core/dist/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const amPackPath = path.resolve(__dirname, "../packages/lang-am/am.json");
const amPack = JSON.parse(fs.readFileSync(amPackPath, "utf8"));

const recallPath = path.resolve(__dirname, "data/search_recall.json");
const recallData = JSON.parse(fs.readFileSync(recallPath, "utf8"));

function rawTokenize(text) {
  return text
    .replace(/[።፣፤፥፧፨፡«».,!?;:()"']/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function evaluateBaselineSearch(documents, queries) {
  const docTokenSets = documents.map((d) => ({
    id: d.id,
    tokens: new Set(rawTokenize(d.text)),
  }));

  let totalRecall = 0;
  const perQuery = [];
  for (const q of queries) {
    const qTokens = rawTokenize(q.query);
    const retrieved = new Set();
    for (const doc of docTokenSets) {
      if (qTokens.some((t) => doc.tokens.has(t))) {
        retrieved.add(doc.id);
      }
    }
    const hits = q.relevant_ids.filter((id) => retrieved.has(id)).length;
    const recall = hits / q.relevant_ids.length;
    totalRecall += recall;
    perQuery.push({ query: q.query, hits, total: q.relevant_ids.length, recall: recall * 100 });
  }
  return {
    macroRecall: (totalRecall / queries.length) * 100,
    perQuery,
  };
}

function evaluateFidelSearch(documents, queries) {
  const docIndex = indexDocuments(
    documents.map((d) => ({ id: d.id, content: d.text })),
    amPack,
  );

  let totalRecall = 0;
  const perQuery = [];
  for (const q of queries) {
    const qIndex = indexQuery(q.query, amPack);
    const qTerms = Object.keys(qIndex.words);
    const retrieved = new Set();
    for (const term of qTerms) {
      const postings = docIndex.words[term] || [];
      for (const entry of postings) {
        for (const docId of Object.keys(entry)) {
          retrieved.add(docId);
        }
      }
    }
    const hits = q.relevant_ids.filter((id) => retrieved.has(id)).length;
    const recall = hits / q.relevant_ids.length;
    totalRecall += recall;
    perQuery.push({
      query: q.query,
      hits,
      total: q.relevant_ids.length,
      recall: recall * 100,
      note: q.note,
    });
  }
  return {
    macroRecall: (totalRecall / queries.length) * 100,
    perQuery,
  };
}

const baseline = evaluateBaselineSearch(recallData.documents, recallData.queries);
const fidel = evaluateFidelSearch(recallData.documents, recallData.queries);

const results = {
  documentCount: recallData.documents.length,
  queryCount: recallData.queries.length,
  baselineRecall: baseline.macroRecall,
  fidelRecall: fidel.macroRecall,
  absoluteGain: fidel.macroRecall - baseline.macroRecall,
  perQuery: fidel.perQuery.map((f, idx) => ({
    query: f.query,
    note: f.note,
    relevant: f.total,
    baselineRecall: baseline.perQuery[idx].recall,
    fidelRecall: f.recall,
  })),
};

const outPath = path.resolve(__dirname, "search_recall_results.json");
fs.writeFileSync(outPath, JSON.stringify(results, null, 2) + "\n", "utf8");

console.log(
  `Search Recall Benchmark (${results.documentCount} docs, ${results.queryCount} queries):`,
);
console.log(`  Without Fidel Tools (exact token): ${results.baselineRecall.toFixed(2)}%`);
console.log(
  `  With Fidel Tools (norm + stem)   : ${results.fidelRecall.toFixed(2)}% (+${results.absoluteGain.toFixed(2)}%)`,
);
