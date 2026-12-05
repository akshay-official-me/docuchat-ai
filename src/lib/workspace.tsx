"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { HelpDialog, ImportDialog, ShareDialog, SourceViewer, SummaryDialog } from "@/components/dialogs";
import { useToast } from "@/components/app/toast";
import { useAISettings } from "@/lib/ai-settings";
import { completeChat, streamChat } from "@/lib/llm";
import { makeChunks, type Chunk } from "@/lib/chunk";
import { bm25, fuse, semantic, type Scored } from "@/lib/retrieve";
import { FOLLOWUP_SYSTEM, buildMessages, compareQuestion } from "@/lib/prompt";
import { embedTexts } from "@/lib/embed";
import { parseFile } from "@/lib/parse";
import { SAMPLE_DOC, SAMPLE_NAME, SUGGESTED, findRecorded } from "@/lib/demo";
import { SEC_DOC, SEC_NAME, MSA_DOC, MSA_NAME } from "@/lib/seed-docs";
import { NOT_FOUND_TEXT, compareTerms, confidence, extractiveAnswer, heuristicFollowUps, isNotFound } from "@/lib/answering";
import { parseFollowUps } from "@/lib/summary";
import type { Backup } from "@/lib/share";
import { getWS, logActivity, recordEvent, update, useWS } from "@/lib/store";
import { buildPreload } from "@/lib/preload";
import * as db from "@/lib/db";
import type { Confidence, Page, StoredDoc, Summary, Turn } from "@/lib/types";

let uid = 0;
const nextId = () => ++uid;
const newDocId = () => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export type ModalState = null | { k: "summary"; id: string } | { k: "source"; docId: string; page?: number; passage: string; context: string } | { k: "help" } | { k: "share" } | { k: "import" };
export const SAMPLES = [
  { name: SAMPLE_NAME, text: SAMPLE_DOC, folder: "HR", tags: ["policy", "remote"] },
  { name: SEC_NAME, text: SEC_DOC, folder: "Security", tags: ["policy", "compliance"] },
  { name: MSA_NAME, text: MSA_DOC, folder: "Legal", tags: ["contract", "vendor"] },
];

function useWorkspaceState() {
  const ai = useAISettings();
  const { toast } = useToast();
  const ws = useWS();
  const useEmb = ws?.settings.semantic ?? true;
  const setUseEmb = (v: boolean) => update((w) => ({ ...w, settings: { ...w.settings, semantic: v } }));
  const recorded = useRef(new Set<number>());
  const [docs, setDocs] = useState<StoredDoc[]>([]);
  const [unselected, setUnselected] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  const vecs = useRef(new Map<string, Float32Array>());
  const pending = useRef(new Set<string>());
  const [embStatus, setEmbStatus] = useState("");
  const [busyDocs, setBusyDocs] = useState(false);
  const [error, setError] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const turnsRef = useRef<Turn[]>([]);
  const [modal, setModal] = useState<ModalState>(null);
  const [cmp, setCmp] = useState({ on: false, a: "", b: "" });
  const abort = useRef<AbortController | null>(null);
  const hasSample = docs.some((d) => d.name === SAMPLE_NAME);

  const chunks = useMemo<Chunk[]>(() => docs.flatMap((d) => d.pages.flatMap((p, i) => makeChunks(d.id, d.name, p.text, p.page, i))), [docs]);
  const counts = useMemo(() => { const m: Record<string, number> = {}; for (const c of chunks) m[c.docId] = (m[c.docId] ?? 0) + 1; return m; }, [chunks]);
  const [scope, setScope] = useState("");
  const scopeFolder = scope && docs.some((d) => d.folder === scope) ? scope : "";
  const inScope = useMemo(() => new Set(docs.filter((d) => !scopeFolder || d.folder === scopeFolder).map((d) => d.id)), [docs, scopeFolder]);
  const selectedPool = useMemo(() => chunks.filter((c) => !unselected.has(c.docId) && inScope.has(c.docId)), [chunks, unselected, inScope]);
  const comparing = cmp.on && !!cmp.a && !!cmp.b && cmp.a !== cmp.b;
  const streaming = turns.some((t) => t.state === "streaming");

  useEffect(() => { turnsRef.current = turns; }, [turns]);

  // Load the library + chat from IndexedDB, and detect a shared link.
  useEffect(() => {
    void (async () => {
      let [d, t] = await Promise.all([db.listDocs(), db.loadChat()]);
      // First visit to the one-click demo: open with documents on the shelf and answers to read, never an empty room.
      const first = getWS();
      if (first.session && !first.preloaded) {
        if (!d.length && !t.length) {
          const now = Date.now();
          d = SAMPLES.map((s, i): StoredDoc => ({ id: newDocId(), name: s.name, folder: s.folder, tags: s.tags, pages: [{ text: s.text }], addedAt: now - 5 * 3_600_000 + i, origin: "sample" }));
          t = buildPreload(d, now);
          await Promise.all([...d.map((x) => db.putDoc(x)), db.saveChat(t)]);
        }
        update((x) => ({ ...x, preloaded: true, onboarded: true }));
      }
      uid = Math.max(uid, ...t.map((x) => x.id), 0);
      t.forEach((x) => recorded.current.add(x.id));
      setDocs((cur) => [...d.filter((x) => !cur.some((y) => y.id === x.id)), ...cur]);
      setTurns((cur) => (cur.length ? cur : t.map((x) => (x.state === "streaming" ? { ...x, state: "done" as const, stopped: true } : x))));
      setReady(true);
    })();
  }, []);
  useEffect(() => {
    if (!ready) return;
    const save = () => void db.saveChat(turns);
    const id = setTimeout(save, turns.some((x) => x.state === "streaming") ? 400 : 0);
    window.addEventListener("pagehide", save);
    return () => { clearTimeout(id); window.removeEventListener("pagehide", save); };
  }, [turns, ready]);

  // Embed any passage without a vector (new uploads and reloaded library alike).
  useEffect(() => {
    if (!ready || !useEmb) return;
    const fresh = chunks.filter((c) => !vecs.current.has(c.id) && !pending.current.has(c.id));
    if (!fresh.length) return;
    fresh.forEach((c) => pending.current.add(c.id));
    void (async () => {
      // Reuse embeddings saved in IndexedDB (matched by chunk id + text hash + model) so reopening a document skips re-embedding.
      const saved = await db.getVecs(fresh.map((c) => c.id));
      const todo: Chunk[] = [];
      for (const c of fresh) {
        const s = saved.get(c.id);
        if (s && s.h === db.textHash(c.text)) vecs.current.set(c.id, s.v); else todo.push(c);
      }
      const reused = fresh.length - todo.length;
      if (!todo.length) { setEmbStatus(`Semantic search ready: reused ${reused} saved passage embedding${reused === 1 ? "" : "s"} (no re-embedding).`); return; }
      const v = await embedTexts(todo.map((c) => c.text), setEmbStatus);
      todo.forEach((c, i) => vecs.current.set(c.id, v[i]));
      void db.putVecs(todo.map((c, i) => ({ id: c.id, h: db.textHash(c.text), v: v[i] })));
      setEmbStatus(reused ? `Semantic search ready (${todo.length} new passages embedded, ${reused} reused from this browser).` : "Semantic search ready (embeddings computed in your browser, saved for next time).");
    })()
      .catch(() => setEmbStatus("Embedding model unavailable — using keyword (BM25) search."))
      .finally(() => fresh.forEach((c) => pending.current.delete(c.id)));
  }, [chunks, useEmb, ready]);

  const say = (m: string) => toast(m);

  const addDoc = useCallback(async (name: string, pages: Page[], origin?: string) => {
    const doc: StoredDoc = { id: newDocId(), name, folder: "", tags: [], pages, addedAt: Date.now(), origin };
    const fresh = pages.flatMap((p, i) => makeChunks(doc.id, name, p.text, p.page, i));
    if (!fresh.length) throw new Error(`${name}: no text found`);
    setDocs((d) => [...d, doc]);
    void db.putDoc(doc);
    logActivity("uploaded", name, "doc");
    return fresh;
  }, []);

  const onFiles = async (files: FileList | File[]) => {
    setError(""); setBusyDocs(true);
    for (const f of Array.from(files)) {
      try { await addDoc(f.name, await parseFile(f)); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    }
    setBusyDocs(false);
  };
  const updateDoc = (id: string, p: Partial<StoredDoc>) => setDocs((all) => all.map((d) => { if (d.id !== id) return d; const n = { ...d, ...p }; void db.putDoc(n); return n; }));
  const removeDoc = (id: string) => { const gone = docs.find((d) => d.id === id); if (gone) logActivity("deleted", gone.name, "doc"); setDocs((d) => d.filter((x) => x.id !== id)); void db.deleteDoc(id); setCmp((c) => ({ ...c, a: c.a === id ? "" : c.a, b: c.b === id ? "" : c.b })); };
  const toggle = (id: string) => setUnselected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const selectMany = (ids: string[], on: boolean) => setUnselected((s) => { const n = new Set(s); ids.forEach((i) => (on ? n.delete(i) : n.add(i))); return n; });

  const retrieve = useCallback(async (question: string, k: number, pool: Chunk[]): Promise<Scored[]> => {
    const lex = bm25(pool, question, k + 2);
    if (useEmb && vecs.current.size) {
      try { const [qv] = await embedTexts([question]); return fuse(lex, semantic(pool, vecs.current, qv, k + 2), k); } catch { /* BM25 only */ }
    }
    return lex.slice(0, k);
  }, [useEmb]);

  const patch = (id: number, p: Partial<Turn>) => setTurns((t) => t.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const suggestFollowUps = async (id: number, question: string, answer: string, hits: Scored[], asked: string[], pool: StoredDoc[]) => {
    let list = heuristicFollowUps(pool, hits, [...asked, question]);
    patch(id, { followUps: list });
    if (ai.mode === "byok" && ai.config) {
      try {
        const r = await completeChat(ai.config, [{ role: "system", content: FOLLOWUP_SYSTEM }, { role: "user", content: `Question: ${question}\nAnswer: ${answer.slice(0, 1200)}` }]);
        const l = parseFollowUps(r); if (l.length) { list = l; patch(id, { followUps: l }); }
      } catch { /* keep the heuristic suggestions */ }
    }
  };

  const ask = async (question: string, o: { base?: Turn[]; pool?: Chunk[]; sample?: boolean } = {}) => {
    question = question.trim();
    if (!question) return;
    const base = o.base ?? turnsRef.current;
    const id = nextId();
    const pool = o.pool ?? selectedPool;
    const sample = o.sample ?? pool.some((c) => c.docName === SAMPLE_NAME);
    const asked = base.map((t) => t.q);
    const turn: Turn = { id, at: Date.now(), q: question, a: "", sources: [], state: "streaming" };
    if (!pool.length) {
      setTurns([...base, { ...turn, state: "error", note: docs.length ? "No documents are selected — tick at least one document in the library." : "Add a document first — upload a PDF/DOCX/CSV/TXT/MD file, add a web page, or load the sample." }]);
      return;
    }
    setTurns([...base, turn]);
    const ctl = new AbortController();
    abort.current = ctl;
    const poolDocs = docs.filter((d) => pool.some((c) => c.docId === d.id));
    try {
      let hits: Scored[]; let conf: Confidence; let ask2 = question; let cmpNames: { a: string; b: string } | undefined;
      if (comparing && !o.pool) {
        const da = docs.find((d) => d.id === cmp.a)!, dbb = docs.find((d) => d.id === cmp.b)!;
        const [ha, hb] = [await retrieve(question, 3, chunks.filter((c) => c.docId === da.id)), await retrieve(question, 3, chunks.filter((c) => c.docId === dbb.id))];
        hits = [...ha, ...hb];
        const ca = confidence(question, ha), cb = confidence(question, hb);
        conf = ca.coverage <= cb.coverage ? ca : cb;
        cmpNames = { a: da.name, b: dbb.name }; ask2 = compareQuestion(da.name, dbb.name, question);
        patch(id, { compare: cmpNames, sources: hits, confidence: conf });
        if (ai.mode === "demo") {
          const part = (name: string, h: Scored[], off: number) => `**${name}**: ${h.length && !isNotFound(confidence(question, h)) ? extractiveAnswer(question, h, 2, off) || "No clear sentence found." : "Nothing relevant found in this document."}`;
          const t = compareTerms(ha, hb);
          const a = [part(da.name, ha, 0), part(dbb.name, hb, ha.length), t.shared.length ? `**Terms in both**: ${t.shared.join(", ")}.` : "**Terms in both**: none found in the retrieved passages."].join("\n\n");
          patch(id, { a, state: "done", extractive: true, note: "Demo mode: side-by-side extractive comparison — quoted sentences and shared terms, not a generated analysis. Use your own key for a written comparison.", notFound: !hits.length });
          void suggestFollowUps(id, question, a, hits, asked, poolDocs);
          return;
        }
      } else {
        hits = await retrieve(question, ws?.settings.answerStyle === "detailed" ? 6 : 4, pool);
        conf = confidence(question, hits);
        const rec = ai.mode === "demo" && sample ? findRecorded(question) : undefined;
        const exact = SUGGESTED.some((s) => norm(s) === norm(question));
        if (ai.mode === "demo" && rec && (exact || !isNotFound(conf))) {
          const sources: Scored[] = [];
          for (const a of rec.anchors) {
            const c = pool.find((x) => x.text.toLowerCase().includes(a.toLowerCase()));
            if (c && !sources.some((s) => s.chunk.id === c.id)) sources.push({ chunk: c, score: 1 });
          }
          patch(id, { sources, confidence: exact ? { level: "high", coverage: 1 } : conf });
          let acc = "";
          for (const w of rec.answer.split(/(\s+)/)) {
            if (ctl.signal.aborted) break;
            acc += w; patch(id, { a: acc });
            await new Promise((r) => setTimeout(r, 18));
          }
          patch(id, { state: "done", stopped: ctl.signal.aborted || undefined, note: "Pre-recorded demo answer on the sample document. Switch to “Use my own key” for live answers on any document." });
          void suggestFollowUps(id, question, acc, sources, asked, poolDocs);
          return;
        }
        const nothing = !hits.length || conf.level === "none" || (ai.mode === "demo" && isNotFound(conf)) || (ai.mode === "byok" && !vecs.current.size && isNotFound(conf) && conf.coverage === 0);
        if (nothing) {
          patch(id, { a: NOT_FOUND_TEXT, notFound: true, state: "done", confidence: conf, sources: conf.level === "none" ? [] : hits });
          void suggestFollowUps(id, question, "", hits, asked, poolDocs);
          return;
        }
        patch(id, { sources: hits, confidence: conf });
        if (ai.mode === "demo") {
          const a = extractiveAnswer(question, hits);
          if (!a) { patch(id, { a: NOT_FOUND_TEXT, notFound: true, state: "done" }); return; }
          patch(id, { a, state: "done", extractive: true, note: "Demo mode: extractive answer — sentences quoted from your document, not generated. Use your own API key for generated, cited answers." });
          void suggestFollowUps(id, question, a, hits, asked, poolDocs);
          return;
        }
      }
      if (!ai.config) { patch(id, { state: "error", note: "Enter your API key in the AI mode panel (or switch back to Demo mode)." }); return; }
      patch(id, { sources: hits, confidence: conf });
      const history = base.filter((t) => t.state === "done" && t.a && !t.notFound).map((t) => ({ q: t.q, a: t.a }));
      let acc = "";
      for await (const d of streamChat(ai.config, buildMessages(ask2, hits, history), ctl.signal)) { acc += d; patch(id, { a: acc }); }
      patch(id, { state: "done" });
      void suggestFollowUps(id, question, acc, hits, asked, poolDocs);
    } catch (e) {
      if (ctl.signal.aborted) patch(id, { state: "done", stopped: true });
      else patch(id, { state: "error", note: e instanceof Error ? e.message : "Request failed" });
    } finally { abort.current = null; }
  };

  const stop = () => { abort.current?.abort(); };
  const regenerate = (t: Turn) => { const i = turnsRef.current.findIndex((x) => x.id === t.id); if (i >= 0) void ask(t.q, { base: turnsRef.current.slice(0, i) }); };
  const resend = (t: Turn, text: string) => { const i = turnsRef.current.findIndex((x) => x.id === t.id); if (i >= 0) void ask(text, { base: turnsRef.current.slice(0, i) }); };

  const loadSample = async () => {
    setError("");
    if (hasSample) return selectedPool;
    const f = await addDoc(SAMPLE_NAME, [{ text: SAMPLE_DOC }]);
    return [...selectedPool, ...f];
  };

  const restore = (b: Backup) => {
    const have = new Set(docs.map((d) => d.id));
    const add = b.docs.filter((d) => !have.has(d.id));
    add.forEach((d) => void db.putDoc(d));
    setDocs((all) => [...all, ...add]);
    if (b.turns.length) { uid = Math.max(uid, ...b.turns.map((t) => t.id)); setTurns(b.turns); }
    say(`Imported ${add.length} document${add.length === 1 ? "" : "s"} and ${b.turns.length} message${b.turns.length === 1 ? "" : "s"}.`);
  };

  const docFor = (id: string) => docs.find((d) => d.id === id);

  // One analytics event + activity entry per finished answer (history loaded from disk is excluded).
  useEffect(() => {
    if (!ready) return;
    for (const t of turns) {
      if (t.state !== "done" || recorded.current.has(t.id)) continue;
      recorded.current.add(t.id);
      const doc = t.sources[0]?.chunk.docName ?? "(no matching document)";
      recordEvent(t.notFound ? "none" : (t.confidence?.level ?? "medium"), ai.mode, doc, t.q);
      logActivity("asked a question in", doc, "chat");
    }
  }, [turns, ready, ai.mode]);

  const askRef = useRef(ask);
  useEffect(() => { askRef.current = ask; });
  /** Always calls the newest `ask`, so onboarding (which just changed the document list) sees the new documents. */
  const askLatest = (q: string) => askRef.current(q);
  const loadSamples = async (names?: string[]) => {
    let added = 0;
    for (const s of SAMPLES) {
      if (names && !names.includes(s.name)) continue;
      if (docs.some((d) => d.name === s.name)) continue;
      const doc: StoredDoc = { id: newDocId(), name: s.name, folder: s.folder, tags: s.tags, pages: [{ text: s.text }], addedAt: Date.now() + added, origin: "sample" };
      setDocs((d) => [...d, doc]); void db.putDoc(doc); logActivity("added sample", s.name, "doc"); added++;
    }
    return added;
  };
  const wipeAll = async () => { await db.clearAll(); setDocs([]); setTurns([]); setUnselected(new Set()); vecs.current.clear(); };

  return {
    ai, ready, docs, setDocs, chunks, counts, unselected, toggle, selectMany, selectedPool, scope: scopeFolder, setScope, useEmb, setUseEmb, embStatus, busyDocs, error, setError,
    turns, setTurns, ask, askLatest, stop, regenerate, resend, streaming, patch, cmp, setCmp, comparing, hasSample, loadSample, loadSamples, wipeAll,
    addDoc, onFiles, updateDoc, removeDoc, restore, docFor, modal, setModal,
  };
}

export type Workspace = ReturnType<typeof useWorkspaceState>;
const Ctx = createContext<Workspace | null>(null);
export const useWorkspace = () => { const v = useContext(Ctx); if (!v) throw new Error("useWorkspace outside provider"); return v; };

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const w = useWorkspaceState();
  const { modal, setModal, docFor, ai, updateDoc, ask, addDoc, turns, docs, restore } = w;
  const summaryDoc = modal?.k === "summary" ? docFor(modal.id) : undefined;
  const srcDoc = modal?.k === "source" ? docFor(modal.docId) : undefined;
  return (
    <Ctx.Provider value={w}>
      {children}
      {modal?.k === "help" && <HelpDialog onClose={() => setModal(null)} />}
      {modal?.k === "import" && <ImportDialog onClose={() => setModal(null)} onAdd={async (n, p, o) => { await addDoc(n, p, o); }} />}
      {modal?.k === "share" && <ShareDialog turns={turns} docs={docs} onRestore={restore} onClose={() => setModal(null)} />}
      {summaryDoc && <SummaryDialog doc={summaryDoc} config={ai.config} onSave={(s: Summary) => updateDoc(summaryDoc.id, { summary: s })} onAsk={(x) => void ask(x)} onClose={() => setModal(null)} />}
      {modal?.k === "source" && srcDoc && <SourceViewer doc={srcDoc} page={modal.page} passage={modal.passage} context={modal.context} onClose={() => setModal(null)} />}
    </Ctx.Provider>
  );
}
