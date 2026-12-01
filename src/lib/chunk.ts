export type Chunk = { id: string; docId: string; docName: string; index: number; text: string; page?: number };

/** Split text into overlapping chunks, preferring paragraph, then sentence boundaries. */
export function chunkText(text: string, opts: { size?: number; overlap?: number } = {}): string[] {
  const size = opts.size ?? 700;
  const overlap = opts.overlap ?? 100;
  const clean = text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) return [];
  // Never cross a markdown heading: each section is packed on its own, keeping its heading as the first line.
  return clean.split(/\n(?=#{1,6}\s)/).flatMap((sec) => packSection(sec.replace(/^#{1,6}\s+/, ""), size, overlap));
}

const join = (a: string, b: string) => (/[.!?:]$/.test(a) ? a + " " + b : a + "\n" + b);

function packSection(text: string, size: number, overlap: number): string[] {
  const units = text.split(/(?<=[.!?])\s+|\n+/).map((u) => u.trim()).filter(Boolean);
  const chunks: string[] = [];
  let cur = "";
  for (const u of units) {
    if (u.length > size) {
      if (cur) { chunks.push(cur); cur = ""; }
      for (let i = 0; i < u.length; i += size - overlap) chunks.push(u.slice(i, i + size));
      continue;
    }
    if (cur && cur.length + u.length + 1 > size) {
      chunks.push(cur);
      cur = overlap > 0 ? tailAtWord(cur, overlap) + " " + u : u;
    } else cur = cur ? join(cur, u) : u;
  }
  if (cur) chunks.push(cur);
  return chunks;
}

function tailAtWord(s: string, n: number) {
  const t = s.slice(-n);
  const sp = t.indexOf(" ");
  return sp > 0 ? t.slice(sp + 1) : t;
}

export function makeChunks(docId: string, docName: string, text: string, page?: number, seq?: number): Chunk[] {
  return chunkText(text).map((t, i) => ({ id: `${docId}:${seq ?? page ?? 0}:${i}`, docId, docName, index: i, text: t, page }));
}
