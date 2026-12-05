// The one-click demo opens with the three sample documents and a short, real answered history: every answer below is
// produced by the same demo-mode rules the Ask box uses (recorded answers for the handbook, quoted sentences otherwise).
import { makeChunks } from "./chunk";
import { bm25 } from "./retrieve";
import { NOT_FOUND_TEXT, confidence, extractiveAnswer, heuristicFollowUps } from "./answering";
import { findRecorded } from "./demo";
import type { Scored } from "./retrieve";
import type { StoredDoc, Turn } from "./types";

const HOUR = 3_600_000;
type Seed = { q: string; kind: "recorded" | "quoted" | "none"; ago: number };
/** Oldest first; the last one is what the visitor reads first. */
export const PRELOAD: Seed[] = [
  { q: "What is the parental leave policy in Germany?", kind: "none", ago: 26 * HOUR },
  { q: "How quickly must a suspected security incident be reported?", kind: "quoted", ago: 5 * HOUR },
  { q: "Can I carry over unused vacation days?", kind: "recorded", ago: 2 * HOUR },
  { q: "How much is the home office stipend?", kind: "recorded", ago: 0.2 * HOUR },
];

export function buildPreload(docs: StoredDoc[], now = Date.now()): Turn[] {
  const chunks = docs.flatMap((d) => d.pages.flatMap((p, i) => makeChunks(d.id, d.name, p.text, p.page, i)));
  const asked: string[] = [];
  return PRELOAD.map((s, i): Turn => {
    const base = { id: i + 1, at: now - s.ago, q: s.q, state: "done" as const };
    asked.push(s.q);
    const hits = bm25(chunks, s.q, 3);
    if (s.kind === "none") return { ...base, a: NOT_FOUND_TEXT, notFound: true, sources: [], confidence: { level: "none", coverage: 0 } };
    if (s.kind === "recorded") {
      const rec = findRecorded(s.q)!;
      const sources: Scored[] = [];
      for (const a of rec.anchors) {
        const c = chunks.find((x) => x.text.toLowerCase().includes(a.toLowerCase()));
        if (c && !sources.some((x) => x.chunk.id === c.id)) sources.push({ chunk: c, score: 1 });
      }
      return { ...base, a: rec.answer, sources, confidence: { level: "high", coverage: 1 }, followUps: heuristicFollowUps(docs, sources, asked), note: "Pre-recorded demo answer on the sample document. Switch to “Use my own key” for live answers on any document." };
    }
    return { ...base, a: extractiveAnswer(s.q, hits), sources: hits, confidence: confidence(s.q, hits), extractive: true, followUps: heuristicFollowUps(docs, hits, asked), note: "Demo mode: extractive answer — sentences quoted from your document, not generated. Use your own API key for generated, cited answers." };
  });
}
