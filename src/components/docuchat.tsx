"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { Button, Card } from "@/components/kit/ui";
import { Answer, Passage } from "@/components/answer";
import { Library } from "@/components/library";
import { EvidencePanel } from "@/components/evidence-panel";
import { Onboarding } from "@/components/onboarding";
import { HelpDialog, ImportDialog, ShareDialog, SourceViewer, SummaryDialog, download } from "@/components/dialogs";
import { SharedView } from "@/components/shared-view";
import { useAISettings } from "@/lib/ai-settings";
import { completeChat, streamChat } from "@/lib/llm";
import { makeChunks, type Chunk } from "@/lib/chunk";
import { bm25, fuse, highlightSentences, semantic, type Scored } from "@/lib/retrieve";
import { FOLLOWUP_SYSTEM, buildMessages, citedNumbers, compareQuestion } from "@/lib/prompt";
import { embedTexts } from "@/lib/embed";
import { ACCEPT, parseFile } from "@/lib/parse";
import { SAMPLE_DOC, SAMPLE_NAME, SUGGESTED, findRecorded } from "@/lib/demo";
import { NOT_FOUND_TEXT, compareTerms, confidence, extractiveAnswer, heuristicFollowUps, isNotFound } from "@/lib/answering";
import { parseFollowUps } from "@/lib/summary";
import { chatToMarkdown, decodeShare, shareHash, type Backup, type SharedChat } from "@/lib/share";
import * as db from "@/lib/db";
import type { Confidence, Page, StoredDoc, Summary, Turn } from "@/lib/types";
import { cn } from "@/lib/cn";
import { HeroArt, IconCheck, IconKeys, IconRefresh, IconStop, IconUpload, IconSpark } from "@/components/kit/icons";

let uid = 0;
const nextId = () => ++uid;
const newDocId = () => `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const LEVEL: Record<Confidence["level"], string> = {
  high: "text-accent", medium: "text-warn", low: "text-danger", none: "text-danger",
};
type ModalState = null | { k: "summary"; id: string } | { k: "source"; docId: string; page?: number; passage: string; context: string } | { k: "help" } | { k: "share" } | { k: "import" };

export function DocuChat() {
  const ai = useAISettings();
  const [docs, setDocs] = useState<StoredDoc[]>([]);
  const [unselected, setUnselected] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  const vecs = useRef(new Map<string, Float32Array>());
  const pending = useRef(new Set<string>());
  const [useEmb, setUseEmb] = useState(true);
  const [embStatus, setEmbStatus] = useState("");
  const [busyDocs, setBusyDocs] = useState(false);
  const [error, setError] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const turnsRef = useRef<Turn[]>([]);
  const [q, setQ] = useState("");
  const [modal, setModal] = useState<ModalState>(null);
  const [cmp, setCmp] = useState({ on: false, a: "", b: "" });
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null);
  const [toast, setToast] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [shared, setShared] = useState<SharedChat | "bad" | null>(null);
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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
  const lastText = turns[turns.length - 1]?.a;
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [turns.length, lastText]);

  // Load the library + chat from IndexedDB, and detect a shared link.
  useEffect(() => {
    const h = shareHash();
    if (h) decodeShare(h).then(setShared).catch(() => setShared("bad"));
    void (async () => {
      const [d, t] = await Promise.all([db.listDocs(), db.loadChat()]);
      uid = Math.max(uid, ...t.map((x) => x.id), 0);
      setDocs((cur) => [...d.filter((x) => !cur.some((y) => y.id === x.id)), ...cur]);
      setTurns((cur) => (cur.length ? cur : t.map((x) => (x.state === "streaming" ? { ...x, state: "done" as const, stopped: true } : x))));
      setReady(true);
    })();
  }, []);
  useEffect(() => {
    if (!ready) return;
    const save = () => void db.saveChat(turns);
    const id = setTimeout(save, 150);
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

  const say = (m: string) => { setToast(m); setTimeout(() => setToast((t) => (t === m ? "" : t)), 4000); };

  const addDoc = useCallback(async (name: string, pages: Page[], origin?: string) => {
    const doc: StoredDoc = { id: newDocId(), name, folder: "", tags: [], pages, addedAt: Date.now(), origin };
    const fresh = pages.flatMap((p, i) => makeChunks(doc.id, name, p.text, p.page, i));
    if (!fresh.length) throw new Error(`${name}: no text found`);
    setDocs((d) => [...d, doc]);
    void db.putDoc(doc);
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
  const removeDoc = (id: string) => { setDocs((d) => d.filter((x) => x.id !== id)); void db.deleteDoc(id); setCmp((c) => ({ ...c, a: c.a === id ? "" : c.a, b: c.b === id ? "" : c.b })); };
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
    setQ(""); setEditing(null);
    const base = o.base ?? turnsRef.current;
    const id = nextId();
    const pool = o.pool ?? selectedPool;
    const sample = o.sample ?? pool.some((c) => c.docName === SAMPLE_NAME);
    const asked = base.map((t) => t.q);
    const turn: Turn = { id, q: question, a: "", sources: [], state: "streaming" };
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
        hits = await retrieve(question, 4, pool);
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

  // Keyboard shortcuts: "/" focus, "?" help, Ctrl/Cmd+Enter send.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        const v = inputRef.current?.value.trim();
        if (v && !document.querySelector("dialog[open]")) { e.preventDefault(); void ask(v); }
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (e.key === "/") { e.preventDefault(); inputRef.current?.focus(); }
      else if (e.key === "?") { e.preventDefault(); setModal({ k: "help" }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const [drag, setDrag] = useState(false);
  const docFor = (id: string) => docs.find((d) => d.id === id);

  if (shared) {
    return shared === "bad"
      ? <Card role="alert" className="mx-auto max-w-lg space-y-3"><p>This share link is damaged or isn’t a DocuChat conversation.</p><Button onClick={() => { history.replaceState(null, "", location.pathname); setShared(null); }}>Open DocuChat</Button></Card>
      : <SharedView chat={shared} onExit={() => { history.replaceState(null, "", location.pathname); setShared(null); }} />;
  }

  const tb = "min-h-11 px-3";
  const summaryDoc = modal?.k === "summary" ? docFor(modal.id) : undefined;
  const srcDoc = modal?.k === "source" ? docFor(modal.docId) : undefined;

  return (
    <div className="grid min-w-0 gap-6 [overflow-wrap:anywhere] lg:grid-cols-[340px_1fr] print:block">
      <aside id="library" className="order-2 min-w-0 space-y-4 print:hidden lg:order-1">
        <AIModePanel />
        <Card className="space-y-3 p-4">
          <h2 className="text-lg font-semibold">Library</h2>
          <label
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); void onFiles(e.dataTransfer.files); }}
            className={cn("flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed p-5 text-center text-sm focus-within:outline-2", drag ? "border-primary bg-primary/5" : "border-border hover:bg-muted")}>
            <IconUpload className="text-primary" /><span className="font-medium">Drop files or click to upload</span>
            <span className="text-xs text-muted-foreground">PDF, DOCX, CSV, TXT or MD · up to 15 MB · parsed locally</span>
            <input data-testid="file-input" type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => e.target.files && void onFiles(e.target.files)} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={loadSample} disabled={hasSample}>Load sample</Button>
            <Button variant="outline" onClick={() => setModal({ k: "import" })}>Web page / paste</Button>
          </div>
          {busyDocs && <p role="status" className="text-xs text-muted-foreground">Reading files…</p>}
          {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
          {ready && docs.length > 0 && <p className="text-xs text-muted-foreground">Saved in this browser (IndexedDB). Nothing is uploaded.</p>}
          <Library docs={docs} counts={counts} unselected={unselected} scope={scopeFolder} onScope={setScope} onToggle={toggle} onSelectMany={selectMany}
            onUpdate={(id, p) => updateDoc(id, p)} onDelete={removeDoc} onSummary={(id) => setModal({ k: "summary", id })} />
          <label className="-mx-2 flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-xs text-muted-foreground">
            <span className="relative flex size-11 shrink-0 items-center justify-center"><input type="checkbox" checked={useEmb} onChange={(e) => setUseEmb(e.target.checked)} className="peer absolute inset-0 m-0 size-11 cursor-pointer opacity-0" /><span aria-hidden className="flex size-6 items-center justify-center rounded-md border-2 border-foreground/50 bg-card text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"><IconCheck width={16} height={16} strokeWidth={2.4} /></span></span>
            <span>Semantic search: embed passages in your browser (downloads a ~23 MB open model once). Off = keyword search.</span>
          </label>
          {embStatus && chunks.length > 0 && <p role="status" className="text-xs text-muted-foreground">{embStatus}</p>}
          {(docs.length > 0 || turns.length > 0) && (
            <button type="button" className="min-h-11 rounded px-1 text-xs text-muted-foreground underline" onClick={() => {
              if (!confirmClear) { setConfirmClear(true); return; }
              void db.clearAll(); setDocs([]); setTurns([]); setUnselected(new Set()); setConfirmClear(false); say("Library and chat deleted from this browser.");
            }}>{confirmClear ? "Click again to delete everything saved here" : "Delete all saved data"}</button>
          )}
        </Card>
      </aside>

      <section aria-label="Chat" className="order-1 flex min-h-[20rem] min-w-0 flex-col lg:order-2 lg:min-h-[28rem]">
        <h1 className="sr-only">AI knowledge assistant: chat with your documents</h1>
        <div role="toolbar" aria-label="Chat tools" className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
          {docs.length > 1 && <Button variant={cmp.on ? "primary" : "outline"} className={tb} aria-pressed={cmp.on} onClick={() => setCmp((c) => ({ on: !c.on, a: c.a || docs[0].id, b: c.b || docs[1].id }))}>Compare two documents</Button>}
          {turns.length > 0 && <>
            <Button variant="outline" className={tb} onClick={() => { download("docuchat-chat.md", chatToMarkdown(turns), "text/markdown"); say("Markdown downloaded."); }}>Export Markdown</Button>
            <Button variant="outline" className={tb} onClick={() => window.print()}>Print / PDF</Button>
            <Button variant="outline" className={tb} onClick={() => setModal({ k: "share" })}>Share</Button>
            <Button variant="outline" className={tb} onClick={() => { if (streaming) stop(); setTurns([]); void db.saveChat([]); }}>Clear chat</Button>
          </>}
          {turns.length === 0 && <Button variant="outline" className={tb} onClick={() => setModal({ k: "share" })}>Import / backup</Button>}
          <Button variant="ghost" className={tb} onClick={() => setModal({ k: "help" })} aria-label="Keyboard shortcuts"><IconKeys />Shortcuts <kbd className="rounded border border-border px-1 font-mono text-xs">?</kbd></Button>
        </div>
        {cmp.on && docs.length > 1 && (
          <div className="mb-4 grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 print:hidden">
            {(["a", "b"] as const).map((k) => (
              <div key={k}>
                <label htmlFor={`cmp-${k}`} className="block text-xs font-medium text-muted-foreground">Document {k.toUpperCase()}</label>
                <select id={`cmp-${k}`} value={cmp[k]} onChange={(e) => setCmp({ ...cmp, [k]: e.target.value })} className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm">
                  {docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            ))}
            <p className="text-xs text-muted-foreground sm:col-span-2">{comparing ? "Questions retrieve passages from each document separately and compare them." : "Pick two different documents."}</p>
          </div>
        )}
        <p className="mb-4 hidden print:block">DocuChat AI conversation — printed {new Date().toLocaleDateString()}</p>
        <div className="flex-1 space-y-6" aria-live="polite">
          {ready && <Onboarding hasSample={hasSample} asked={turns.length > 0} sourceOpened={turns.some((t) => t.active !== undefined)} busy={streaming}
            onLoad={() => void loadSample()} onAsk={async () => { const p = await loadSample(); void ask(SUGGESTED[0], { pool: p, sample: true }); }} />}
          {!turns.length && (
            <Card className="space-y-4 overflow-hidden">
              <div className="grid items-center gap-5 sm:grid-cols-[1fr_15rem]">
                <div className="space-y-3">
                  <p className="kicker">Private by design · sample handbook included</p>
                  <p className="serif text-3xl font-semibold leading-tight tracking-tight sm:text-4xl" aria-hidden="true">Chat with your documents<span className="text-primary">.</span> See the sentence behind every answer.</p>
                </div>
                <HeroArt className="mx-auto w-full max-w-60" />
              </div>
              <p className="text-muted-foreground">Build a private library of PDFs, Word files, CSVs, web pages and notes, then ask questions across any selection. Answers stream with numbered citations, a confidence indicator and the supporting passage highlighted. Everything runs in your browser.</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={async () => { const p = await loadSample(); void ask(SUGGESTED[0], { pool: p, sample: true }); }}><IconSpark />Load the sample and ask a question</Button>
                <a href="#library" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium underline underline-offset-4 lg:hidden">Or upload your own ↓</a>
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>Load the sample document (or upload your own).</li>
                <li>Ask a question — try one below.</li>
                <li>Click a citation number to jump to its source.</li>
              </ol>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED.map((s) => (
                  <Button key={s} variant="outline" className="h-auto whitespace-normal text-left" onClick={async () => { const p = await loadSample(); void ask(s, { pool: p, sample: true }); }}>{s}</Button>
                ))}
              </div>
            </Card>
          )}
          {turns.map((t, ti) => (
            <article key={t.id} className="space-y-3" aria-label="Question and answer">
              {editing?.id === t.id ? (
                <form className="ml-auto flex max-w-[95%] gap-2 print:hidden" onSubmit={(e) => { e.preventDefault(); resend(t, editing.text); }}>
                  <label htmlFor={`edit-${t.id}`} className="sr-only">Edit your question</label>
                  <input id={`edit-${t.id}`} autoFocus value={editing.text} onChange={(e) => setEditing({ id: t.id, text: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setEditing(null)} className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm" />
                  <Button type="submit" disabled={!editing.text.trim()}>Resend</Button>
                  <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                </form>
              ) : (
                <div className="flex flex-col items-end">
                  <p className="serif w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-base text-primary-foreground">{t.q}</p>
                  {!streaming && <button type="button" onClick={() => setEditing({ id: t.id, text: t.q })} aria-label={`Edit and resend: ${t.q}`} title="Edit and resend (replaces this and later answers)" className="min-h-11 rounded px-2 text-xs text-muted-foreground underline print:hidden">Edit &amp; resend</button>}
                </div>
              )}
              <Card className="space-y-3 border-l-4 border-l-primary">
                {t.compare && <p className="text-xs font-medium text-muted-foreground">Comparing “{t.compare.a}” with “{t.compare.b}”</p>}
                {t.a ? <Answer text={t.a} onCite={(n) => { patch(t.id, { active: n }); document.getElementById(`src-${t.id}-${n}`)?.scrollIntoView?.({ block: "nearest" }); }} /> : t.state === "streaming" ? <p className="text-sm text-muted-foreground">Searching passages…</p> : null}
                {t.state === "streaming" && t.a && <span className="inline-block h-4 w-1 animate-pulse bg-foreground align-middle" aria-hidden />}
                {t.stopped && <p className="text-xs text-muted-foreground">Generation stopped.</p>}
                {t.notFound && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"><strong>Not found in the selected documents.</strong> No answer was generated, so nothing is made up.</p>}
                {t.confidence && !t.notFound && t.state !== "streaming" && (
                  <p className="text-xs text-muted-foreground" data-testid="confidence">
                    Retrieval confidence: <strong className={LEVEL[t.confidence.level]}>{t.confidence.level === "high" ? "High" : t.confidence.level === "medium" ? "Medium" : "Low"}</strong> ({Math.round(t.confidence.coverage * 100)}% of your question’s terms found in the top passages{t.confidence.level === "low" ? " — check the sources" : ""})
                  </p>
                )}
                {t.note && <p role={t.state === "error" ? "alert" : undefined} className={cn("text-xs", t.state === "error" ? "text-red-700 dark:text-red-300" : "text-muted-foreground")}>{t.note}</p>}
                <EvidencePanel turn={t} />
                {t.sources.length > 0 && (
                  <div className="space-y-2 border-t border-border pt-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t.notFound ? "Closest passages (low relevance)" : "Sources"}</h3>
                    {t.sources.map((s, i) => {
                      const n = i + 1;
                      const cited = citedNumbers(t.a, t.sources.length).includes(n);
                      const marks = highlightSentences(s.chunk.text, `${t.q} ${t.a}`);
                      return (
                        <div key={s.chunk.id} id={`src-${t.id}-${n}`}
                          className={cn("break-inside-avoid rounded-lg border p-3 text-sm", t.active === n ? "border-primary ring-2 ring-primary/30" : "border-border", !cited && t.a && !t.notFound && "opacity-70")}>
                          <p className="mb-1 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span className="rounded bg-primary/15 px-1.5 font-semibold text-primary">{n}</span>
                            <span>{s.chunk.docName}{s.chunk.page ? ` · p.${s.chunk.page}` : ""}</span>
                            {docFor(s.chunk.docId) && <button type="button" onClick={() => setModal({ k: "source", docId: s.chunk.docId, page: s.chunk.page, passage: s.chunk.text, context: `${t.q} ${t.a}` })} aria-label={`Open source ${n} in the document`} className="-my-2 ml-auto min-h-11 rounded px-2 text-primary hover:underline print:hidden">View in document</button>}
                          </p>
                          <p className="whitespace-pre-line leading-relaxed"><Passage text={s.chunk.text} marks={marks} /></p>
                        </div>
                      );
                    })}
                  </div>
                )}
                {t.state !== "streaming" && ti === turns.length - 1 && (
                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <Button variant="outline" className={tb} onClick={() => regenerate(t)}><IconRefresh />Regenerate</Button>
                  </div>
                )}
                {t.state !== "streaming" && ti === turns.length - 1 && t.followUps && t.followUps.length > 0 && (
                  <div className="space-y-2 print:hidden">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Suggested follow-ups <span className="font-normal normal-case">({ai.mode === "byok" ? "AI-suggested" : "from the document outline"})</span></h3>
                    <div className="flex flex-wrap gap-2">{t.followUps.map((f) => <Button key={f} variant="outline" className="h-auto whitespace-normal text-left" onClick={() => void ask(f)}>{f}</Button>)}</div>
                  </div>
                )}
              </Card>
            </article>
          ))}
          <div ref={endRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="sticky bottom-0 z-10 mt-6 flex gap-2 border-t border-border bg-background pb-2 pt-3 print:hidden">
          <label htmlFor="q" className="sr-only">Ask a question about your documents</label>
          <input id="q" ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={docs.length ? (comparing ? "Ask something to compare…" : scopeFolder ? `Ask about folder “${scopeFolder}”…  ( / )` : "Ask about your documents…  ( / )") : "Load a document, then ask…"} aria-keyshortcuts="/"
            className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-4 py-2.5 text-sm" />
          {streaming ? <Button type="button" variant="outline" onClick={stop}><IconStop width={14} height={14} />Stop</Button> : <Button type="submit" disabled={!q.trim()}>Ask</Button>}
        </form>
        <p role="status" className="sr-only">{toast}</p>
        {toast && <p aria-hidden className="fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-foreground px-3 py-2 text-xs text-background print:hidden">{toast}</p>}
      </section>

      {modal?.k === "help" && <HelpDialog onClose={() => setModal(null)} />}
      {modal?.k === "import" && <ImportDialog onClose={() => setModal(null)} onAdd={async (n, p, o) => { await addDoc(n, p, o); }} />}
      {modal?.k === "share" && <ShareDialog turns={turns} docs={docs} onRestore={restore} onClose={() => setModal(null)} />}
      {summaryDoc && <SummaryDialog doc={summaryDoc} config={ai.config} onSave={(s: Summary) => updateDoc(summaryDoc.id, { summary: s })} onAsk={(x) => void ask(x)} onClose={() => setModal(null)} />}
      {modal?.k === "source" && srcDoc && <SourceViewer doc={srcDoc} page={modal.page} passage={modal.passage} context={modal.context} onClose={() => setModal(null)} />}
    </div>
  );
}
