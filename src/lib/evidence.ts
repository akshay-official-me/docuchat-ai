// Answer evidence: for each sentence of an answer, which retrieved passage it overlaps most, and whether any does.
// This is a HEURISTIC word-overlap check (stemmed content words), not a model probability and not proof of correctness.
import type { Scored } from "./retrieve";
import { stems } from "./answering";

export type EvidenceStatus = "supported" | "weak" | "unsupported";
export type EvidenceItem = {
  text: string; status: EvidenceStatus; overlap: number;
  source?: number;          // 1-based index of the best-matching retrieved passage
  snippet?: string;         // the sentence of that passage that matches best
  missingNumbers?: string[]; // figures in the sentence that the best passage does not contain: a supported-looking sentence is capped at weak
  citedMismatch?: boolean;  // the answer cited [n] but none of the cited passages overlap
};
export const SUPPORTED_AT = 0.6, WEAK_AT = 0.3;

const clean = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[\d{1,2}\]/g, "").replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
// A citation written after the full stop ("year. [1]") belongs to the sentence before it.
const sentenceSplit = (t: string) => t.split(/\n+/).flatMap((l) => l.replace(/([.!?])\s+(\[\d{1,2}\])/g, "$1$2").split(/(?<=[.!?](?:\[\d{1,2}\])*)\s+/)).map((s) => s.trim()).filter(Boolean);

/** Answer sentences worth checking: drops fragments, headings-only lines and "**Doc name**:" labels with no content. */
export function claimsOf(answer: string): { text: string; cites: number[] }[] {
  return sentenceSplit(answer).map((raw) => ({
    text: clean(raw), cites: [...raw.matchAll(/\[(\d{1,2})\]/g)].map((m) => Number(m[1])),
  })).filter((c) => new Set(stems(c.text)).size >= 3);
}

const overlapOf = (claimStems: string[], passage: string) => {
  const have = new Set(stems(passage));
  return claimStems.length ? claimStems.filter((t) => have.has(t)).length / claimStems.length : 0;
};
const status = (o: number): EvidenceStatus => (o >= SUPPORTED_AT ? "supported" : o >= WEAK_AT ? "weak" : "unsupported");

export function checkEvidence(answer: string, sources: Scored[]): EvidenceItem[] {
  return claimsOf(answer).map(({ text, cites }) => {
    const cs = [...new Set(stems(text))];
    const scores = sources.map((s) => overlapOf(cs, s.chunk.text));
    let best = -1, bo = 0;
    scores.forEach((o, i) => { if (o > bo) { bo = o; best = i; } });
    const nums = [...new Set(text.match(/\d[\d,.]*\d|\d/g) ?? [])].map((n) => n.replace(/[.,]$/, ""));
    const hay = best >= 0 ? sources[best].chunk.text : "";
    const missing = nums.filter((n) => !new RegExp(`(^|[^\\d])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\    const st = status(bo);")}($|[^\\d])`).test(hay));
    let st = status(bo);
    if (st === "supported" && missing.length) st = "weak";
    let snippet: string | undefined;
    if (best >= 0 && st !== "unsupported") {
      snippet = sentenceSplit(sources[best].chunk.text).map((s) => ({ s, o: overlapOf(cs, s) })).sort((a, b) => b.o - a.o)[0]?.s.replace(/^#+\s*/, "");
    }
    const valid = cites.filter((n) => n >= 1 && n <= sources.length);
    const citedMismatch = valid.length > 0 && valid.every((n) => scores[n - 1] < WEAK_AT) ? true : undefined;
    return { text, status: st, overlap: bo, missingNumbers: missing.length ? missing : undefined, source: st === "unsupported" ? undefined : best + 1, snippet, citedMismatch };
  });
}

export const summarize = (items: EvidenceItem[]) => ({
  total: items.length, supported: items.filter((i) => i.status === "supported").length,
  weak: items.filter((i) => i.status === "weak").length, unsupported: items.filter((i) => i.status === "unsupported").length,
});
