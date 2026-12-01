// Share a conversation with no backend: a self-contained JSON file, or a read-only link whose hash carries the data.
import type { StoredDoc, Turn } from "./types";

export type SharedTurn = { q: string; a: string; sources: { doc: string; page?: number; text: string }[]; confidence?: string };
export type SharedChat = { v: 1; title: string; turns: SharedTurn[] };
export type Backup = { v: 1; kind: "docuchat-backup"; docs: StoredDoc[]; turns: Turn[] };

export function toShared(turns: Turn[], title = "DocuChat conversation"): SharedChat {
  return {
    v: 1, title,
    turns: turns.filter((t) => t.state === "done" && t.a).map((t) => ({
      q: t.q, a: t.a, confidence: t.confidence?.level,
      sources: t.sources.map((s) => ({ doc: s.chunk.docName, page: s.chunk.page, text: s.chunk.text.slice(0, 400) })),
    })),
  };
}

const b64u = (b: Uint8Array) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function pipe(data: Uint8Array, ts: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(ts)).arrayBuffer());
}

export async function encodeShare(c: SharedChat): Promise<string> {
  return b64u(await pipe(new TextEncoder().encode(JSON.stringify(c)), new CompressionStream("gzip")));
}
const MAX_DECODED = 2 * 1024 * 1024;
export async function decodeShare(s: string): Promise<SharedChat> {
  const stream = new Blob([unb64u(s) as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  const reader = stream.getReader();
  const parts: Uint8Array[] = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > MAX_DECODED) throw new Error("Shared data is too large"); parts.push(value); }
  const all = new Uint8Array(n); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return validateShared(JSON.parse(new TextDecoder().decode(all)));
}

const str = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");
export function validateShared(j: unknown): SharedChat {
  const o = j as Partial<SharedChat> | null;
  if (!o || o.v !== 1 || !Array.isArray(o.turns)) throw new Error("This isn't a DocuChat share");
  return {
    v: 1, title: str(o.title, 120) || "Shared conversation",
    turns: o.turns.slice(0, 200).map((t) => ({
      q: str(t?.q, 2000), a: str(t?.a, 20000), confidence: str(t?.confidence, 10) || undefined,
      sources: (Array.isArray(t?.sources) ? t.sources : []).slice(0, 12).map((s) => ({ doc: str(s?.doc, 200), page: typeof s?.page === "number" ? s.page : undefined, text: str(s?.text, 600) })),
    })),
  };
}

export const SHARE_HASH = "#s=";
export function shareHash(): string | null { return typeof location !== "undefined" && location.hash.startsWith(SHARE_HASH) ? location.hash.slice(SHARE_HASH.length) : null; }

export function chatToMarkdown(turns: Turn[], title = "DocuChat conversation"): string {
  const lines = [`# ${title}`, "", `_Exported ${new Date().toISOString().slice(0, 10)} from DocuChat AI. Answers cite numbered passages from the uploaded documents._`, ""];
  for (const t of turns) {
    if (!t.a && !t.note) continue;
    lines.push(`## ${t.q.replace(/\n+/g, " ")}`, "", t.a || `_${t.note}_`, "");
    if (t.confidence) lines.push(`_Confidence: ${t.confidence.level}${t.extractive ? " · extractive answer (no AI used)" : ""}_`, "");
    if (t.sources.length) {
      lines.push("**Sources**", "");
      t.sources.forEach((s, i) => lines.push(`${i + 1}. ${s.chunk.docName}${s.chunk.page ? `, p.${s.chunk.page}` : ""} — “${s.chunk.text.replace(/\s+/g, " ").slice(0, 220)}…”`));
      lines.push("");
    }
  }
  return lines.join("\n");
}

export function validateBackup(j: unknown): Backup {
  const o = j as Partial<Backup> | null;
  if (!o || o.kind !== "docuchat-backup" || !Array.isArray(o.docs)) throw new Error("This isn't a DocuChat backup file");
  const docs: StoredDoc[] = o.docs.slice(0, 100).map((d, i) => ({
    id: str(d?.id, 60) || `imp${i}`, name: str(d?.name, 200) || "Imported document", folder: str(d?.folder, 60), tags: (Array.isArray(d?.tags) ? d.tags : []).map((t) => str(t, 30)).filter(Boolean).slice(0, 10),
    pages: (Array.isArray(d?.pages) ? d.pages : []).slice(0, 2000).map((p) => ({ page: typeof p?.page === "number" ? p.page : undefined, text: str(p?.text, 500_000) })),
    addedAt: typeof d?.addedAt === "number" ? d.addedAt : Date.now(), origin: d?.origin ? str(d.origin, 500) : undefined,
  }));
  return { v: 1, kind: "docuchat-backup", docs, turns: Array.isArray(o.turns) ? (o.turns as Turn[]).slice(0, 300).map((t) => ({ ...t, state: t.state === "streaming" ? "done" : t.state })) : [] };
}
