import OpenAI from "openai";
import { chunkDocument } from "./chunking.js";
import { insertChunk, searchSimilarChunks, supersedeChunks } from "./db.js";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function embed(text) {
  const res = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return res.data[0].embedding;
}

// ---------------------------------------------------------
// INDEXING: chunk documents + store in pgvector
// ---------------------------------------------------------
export async function indexDocument(doc, { docVersion = 1 } = {}) {
  // doc = { content: "...", source: "handbook.pdf", title: "Handbook" }

  // Retire any older chunks for this source before writing new ones
  await supersedeChunks(doc.source);

  const chunks = chunkDocument(doc);

  for (const chunk of chunks) {
    const embedding = await embed(chunk.text);
    await insertChunk({
      text: chunk.text,
      source: chunk.source,
      title: chunk.title,
      chunkIndex: chunk.chunkIndex,
      embedding,
      docVersion,
    });
  }

  console.log(`Indexed ${chunks.length} chunks from "${doc.source}" (v${docVersion})`);
}

// ---------------------------------------------------------
// QUERY: search the database + answer with cited sources
// ---------------------------------------------------------
export async function askQuestion(query) {
  const queryEmbedding = await embed(query);
  const matches = await searchSimilarChunks(queryEmbedding, 4);

  if (matches.length === 0) {
    return { answer: "I couldn't find anything relevant in the knowledge base.", sources: [] };
  }

  const context = matches
    .map((m, i) => `[${i + 1}] (${m.source}) ${m.text}`)
    .join("\n\n");

  const prompt = `
Answer the question using only the context below.
Add the source number in square brackets after each claim, e.g. [1].
If the answer isn't in the context, say you don't know.

Context:
${context}

Question: ${query}
`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
  });

  const sources = [...new Map(
    matches.map((m, i) => [m.source, { index: i + 1, source: m.source, title: m.title, similarity: m.similarity }])
  ).values()];

  return {
    answer: completion.choices[0].message.content,
    sources,
  };
}

// ---------------------------------------------------------
// EXAMPLE USAGE
// ---------------------------------------------------------
async function main() {
  await indexDocument({
    content: `RAG (Retrieval-Augmented Generation) is a technique that combines information
    retrieval with LLM-based text generation. Instead of relying only on knowledge baked into
    the model's weights, the system first retrieves relevant fragments from an external
    knowledge base, then feeds them to the model as context for generating an answer.
    This means the system's knowledge can be updated without retraining the model — just
    change the contents of the document store.`,
    source: "rag-intro.md",
    title: "Introduction to RAG",
  });

  const result = await askQuestion("How does RAG work and why is it useful?");

  console.log("\nAnswer:\n", result.answer);
  console.log("\nSources:");
  result.sources.forEach((s) => {
    console.log(`[${s.index}] ${s.title} (${s.source}) — similarity: ${s.similarity.toFixed(3)}`);
  });
}

main();
