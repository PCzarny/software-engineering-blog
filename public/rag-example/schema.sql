-- Requires the pgvector extension:
-- CREATE EXTENSION IF NOT EXISTS vector;
-- (available by default on Supabase/Neon; locally: apt install postgresql-16-pgvector)

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS document_chunks (
  id SERIAL PRIMARY KEY,
  text TEXT NOT NULL,
  source TEXT NOT NULL,          -- e.g. filename, URL
  title TEXT,                    -- e.g. document title
  chunk_index INT,
  doc_version INT NOT NULL DEFAULT 1,   -- bumped every time the source doc changes
  is_current BOOLEAN NOT NULL DEFAULT true, -- false = superseded by a newer version
  embedding VECTOR(1536),        -- dimension depends on the embedding model
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Speeds up similarity search (HNSW - fast and accurate)
CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx
  ON document_chunks
  USING hnsw (embedding vector_cosine_ops);

-- Only ever search against the current version of each document
CREATE INDEX IF NOT EXISTS document_chunks_current_idx
  ON document_chunks (source)
  WHERE is_current = true;
