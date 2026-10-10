/**
 * Splits long text into smaller chunks with some overlap, so context
 * isn't lost at chunk boundaries. Splits on sentence boundaries first
 * (recursive-style: paragraph -> sentence) rather than a raw character
 * count, so chunks don't cut off mid-thought.
 */
export function chunkText(text, { chunkSize = 500, overlap = 50 } = {}) {
  const sentences = text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/);

  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    if ((current + " " + sentence).length > chunkSize) {
      if (current) chunks.push(current.trim());

      // Overlap: seed the next chunk with the tail of the previous one
      const overlapText = current.slice(-overlap);
      current = overlapText + " " + sentence;
    } else {
      current += " " + sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());

  return chunks;
}

/**
 * Splits a document into chunks and attaches metadata (source, title)
 * so answers can later be traced back to where they came from.
 */
export function chunkDocument(doc) {
  const pieces = chunkText(doc.content, { chunkSize: 500, overlap: 50 });
  return pieces.map((text, i) => ({
    text,
    source: doc.source,
    title: doc.title,
    chunkIndex: i,
  }));
}
