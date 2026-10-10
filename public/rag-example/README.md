# RAG Example (Node.js + pgvector)

A minimal, working Retrieval-Augmented Generation pipeline: chunking, embeddings,
pgvector storage with basic versioning, and source-cited answers.

## Setup

```bash
npm install
psql $DATABASE_URL -f schema.sql
```

## Run

```bash
OPENAI_API_KEY=your_key DATABASE_URL=postgres://user:pass@host:5432/db npm start
```

## Files

- `chunking.js` — splits documents into overlapping, sentence-aware chunks
- `schema.sql` — pgvector table + HNSW index + chunk versioning columns
- `db.js` — insert/search/supersede against Postgres
- `rag-full.js` — full pipeline: index a document, then ask a question with cited sources
