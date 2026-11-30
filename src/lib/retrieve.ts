import type { Chunk } from "./chunk";

const STOP = new Set("a an and are as at be by for from has have how i in is it its of on or that the this to was were what when where which who why will with you your do does can".split(" "));
export const tokenize = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));

export type Scored = { chunk: Chunk; score: number };

/** BM25 over chunks (k1=1.5, b=0.75). Works instantly with no model download. */
export function bm25(chunks: Chunk[], query: string, k = 4): Scored[] {
  const docs = chunks.map((c) => tokenize(c.text));
  const N = docs.length;
  if (!N) return [];
  const avg = docs.reduce((a, d) => a + d.length, 0) / N || 1;
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d)) df.set(t, (df.get(t) ?? 0) + 1);
  const q = [...new Set(tokenize(query))];
  const scored = chunks.map((chunk, i) => {
    const tf = new Map<string, number>();
    for (const t of docs[i]) tf.set(t, (tf.get(t) ?? 0) + 1);
    let score = 0;
    for (const t of q) {
      const f = tf.get(t);
      if (!f) continue;
      const idf = Math.log(1 + (N - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
      score += (idf * f * 2.5) / (f + 1.5 * (0.25 + 0.75 * (docs[i].length / avg)));
    }
    return { chunk, score };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}

export const cosine = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let d = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return d / (Math.sqrt(na) * Math.sqrt(nb) || 1);
};

/** Semantic search over precomputed embeddings; falls back to BM25 when vectors are missing. */
export function semantic(chunks: Chunk[], vecs: Map<string, Float32Array>, qvec: ArrayLike<number>, k = 4): Scored[] {
  return chunks
    .filter((c) => vecs.has(c.id))
    .map((chunk) => ({ chunk, score: cosine(vecs.get(chunk.id)!, qvec) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/** Reciprocal-rank fusion of two ranked lists (hybrid retrieval). */
export function fuse(a: Scored[], b: Scored[], k = 4): Scored[] {
  const m = new Map<string, Scored>();
  for (const list of [a, b]) list.forEach((s, r) => {
    const prev = m.get(s.chunk.id);
    const add = 1 / (60 + r);
    m.set(s.chunk.id, { chunk: s.chunk, score: (prev?.score ?? 0) + add });
  });
  return [...m.values()].sort((x, y) => y.score - x.score).slice(0, k);
}

/** Sentences of a chunk that best overlap the answer + question → used to highlight evidence. */
export function highlightSentences(chunkText: string, context: string, max = 2): string[] {
  const ctx = new Set(tokenize(context));
  const sents = chunkText.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const scored = sents.map((s) => {
    const toks = tokenize(s);
    const hit = toks.filter((t) => ctx.has(t)).length;
    return { s, score: toks.length ? hit / Math.sqrt(toks.length) : 0 };
  });
  return scored.filter((x) => x.score > 0.8).sort((a, b) => b.score - a.score).slice(0, max).map((x) => x.s);
}
