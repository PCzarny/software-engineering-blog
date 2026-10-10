import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL, // e.g. postgres://user:pass@host:5432/db
});

/**
 * Marks all existing chunks for a source as no longer current.
 * Call this before re-indexing a document that changed, so stale
 * chunks stop showing up in search results (kept around for audit/history).
 */
export async function supersedeChunks(source) {
  await pool.query(
    `UPDATE document_chunks SET is_current = false WHERE source = $1 AND is_current = true`,
    [source]
  );
}

export async function insertChunk({ text, source, title, chunkIndex, embedding, docVersion = 1 }) {
  const vectorLiteral = `[${embedding.join(",")}]`;

  await pool.query(
    `INSERT INTO document_chunks (text, source, title, chunk_index, embedding, doc_version)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [text, source, title, chunkIndex, vectorLiteral, docVersion]
  );
}

/**
 * Finds the topK most similar chunks to the given query vector.
 * The <=> operator is cosine distance (smaller = more similar).
 * Only searches chunks from the current version of each document.
 */
export async function searchSimilarChunks(queryEmbedding, topK = 4) {
  const vectorLiteral = `[${queryEmbedding.join(",")}]`;

  const { rows } = await pool.query(
    `SELECT text, source, title, chunk_index,
            1 - (embedding <=> $1) AS similarity
     FROM document_chunks
     WHERE is_current = true
     ORDER BY embedding <=> $1
     LIMIT $2`,
    [vectorLiteral, topK]
  );

  return rows;
}
