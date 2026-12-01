// Demo-mode answering helpers: retrieval confidence, "not found" detection, extractive answers and follow-up ideas.
// Nothing here calls a model: it is deterministic text processing, and the UI labels it as such.
import type { Scored } from "./retrieve";
import { tokenize } from "./retrieve";
import type { Confidence, StoredDoc } from "./types";
import { extractiveFaq } from "./summary";

const stem = (w: string) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w);
export const stems = (s: string) => tokenize(s).map(stem);

/** Share of distinct question terms found in the top passages (0..1). Honest, lexical, and cheap. */
export function coverage(question: string, hits: Scored[]): number {
  const q = [...new Set(stems(question))];
  if (!q.length || !hits.length) return 0;
  const have = new Set(hits.slice(0, 3).flatMap((h) => stems(h.chunk.text)));
  return q.filter((t) => have.has(t)).length / q.length;
}

export const NOT_FOUND_BELOW = 0.34;

export function confidence(question: string, hits: Scored[]): Confidence {
  const c = coverage(question, hits);
  if (!hits.length || c === 0) return { level: "none", coverage: 0 };
  return { level: c < NOT_FOUND_BELOW ? "low" : c < 0.67 ? "medium" : "high", coverage: c };
}
export const isNotFound = (c: Confidence) => c.level === "none" || c.level === "low";

export const NOT_FOUND_TEXT = "I couldn't find this in the selected documents, so I won't guess. Try rephrasing, select more documents, or add the document that covers it.";

const sentences = (t: string) => t.split(/\n+/).flatMap((l) => l.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/)).map((s) => s.trim()).filter((s) => s.length > 15);

/** Best-matching sentences from the top passages, with [n] citations. Quotes the document; never invents text. */
export function extractiveAnswer(question: string, hits: Scored[], max = 2, offset = 0): string {
  const q = new Set(stems(question));
  const cands: { s: string; n: number; score: number }[] = [];
  hits.slice(0, 3).forEach((h, i) => {
    for (const s of sentences(h.chunk.text)) {
      const toks = stems(s);
      const hit = toks.filter((t) => q.has(t)).length;
      if (hit) cands.push({ s: s.replace(/^#+\s*/, ""), n: i + 1, score: hit / Math.sqrt(toks.length || 1) });
    }
  });
  const top = cands.sort((a, b) => b.score - a.score).slice(0, max);
  return top.map((c) => `${c.s} [${c.n + offset}]`).join(" ");
}

/** Terms shared by two result sets / unique to each: a deterministic "compare" for demo mode. */
export function compareTerms(a: Scored[], b: Scored[]) {
  const set = (h: Scored[]) => new Set(h.flatMap((x) => tokenize(x.chunk.text)).filter((t) => t.length > 3 && !/^\d+$/.test(t)));
  const A = set(a), B = set(b);
  const shared = [...A].filter((t) => B.has(t)).slice(0, 8);
  return { shared, onlyA: [...A].filter((t) => !B.has(t)).slice(0, 6), onlyB: [...B].filter((t) => !A.has(t)).slice(0, 6) };
}

/** Follow-up suggestions without a model: auto-FAQ questions from the cited documents, closest to what was just asked first. */
export function heuristicFollowUps(docs: StoredDoc[], hits: Scored[], asked: string[], n = 3): string[] {
  const ids = new Set(hits.map((h) => h.chunk.docId));
  const askedKey = new Set(asked.map((a) => a.toLowerCase().replace(/[^a-z0-9]/g, "")));
  const used = docs.filter((d) => ids.has(d.id));
  const src = used.length ? used : docs;
  const heads = new Set(hits.map((h) => h.chunk.text.split("\n")[0].toLowerCase()));
  const all = src.flatMap((d) => (d.summary?.faq ?? extractiveFaq(d.pages.map((p) => p.text).join("\n\n"))).map((f) => f.q));
  const fresh = [...new Set(all.filter((q) => !askedKey.has(q.toLowerCase().replace(/[^a-z0-9]/g, ""))))];
  // Prefer sections the answer did not already draw on.
  const covered = (q: string) => [...heads].some((h) => h.length > 2 && q.toLowerCase().includes(h));
  const other = fresh.filter((q) => !covered(q));
  return [...other, ...fresh.filter(covered)].slice(0, n);
}
