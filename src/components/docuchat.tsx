"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { Badge, Button, Card } from "@/components/kit/ui";
import { Answer, Passage } from "@/components/answer";
import { useAISettings } from "@/lib/ai-settings";
import { streamChat } from "@/lib/llm";
import { makeChunks, type Chunk } from "@/lib/chunk";
import { bm25, fuse, highlightSentences, semantic, type Scored } from "@/lib/retrieve";
import { buildMessages, citedNumbers } from "@/lib/prompt";
import { embedTexts } from "@/lib/embed";
import { ACCEPT, parseFile } from "@/lib/parse";
import { SAMPLE_DOC, SAMPLE_NAME, SUGGESTED, findRecorded } from "@/lib/demo";
import { cn } from "@/lib/cn";

type Doc = { id: string; name: string; chunks: number; pages?: number };
type Turn = { id: number; q: string; a: string; sources: Scored[]; state: "streaming" | "done" | "error"; note?: string; active?: number };

let uid = 0;
const nextId = () => ++uid;

export function DocuChat() {
  const ai = useAISettings();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const vecs = useRef(new Map<string, Float32Array>());
  const [useEmb, setUseEmb] = useState(true);
  const [embStatus, setEmbStatus] = useState("");
  const [busyDocs, setBusyDocs] = useState(false);
  const [error, setError] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const hasSample = docs.some((d) => d.name === SAMPLE_NAME);

  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [turns]);

  const embedNew = useCallback(async (fresh: Chunk[]) => {
    if (!useEmb || !fresh.length) return;
    try {
      const v = await embedTexts(fresh.map((c) => c.text), setEmbStatus);
      fresh.forEach((c, i) => vecs.current.set(c.id, v[i]));
      setEmbStatus("Semantic search ready (embeddings computed in your browser).");
    } catch {
      setEmbStatus("Embedding model unavailable — using keyword (BM25) search.");
    }
  }, [useEmb]);

  const addDoc = useCallback(async (name: string, pages: { page?: number; text: string }[]) => {
    const id = `d${nextId()}`;
    const fresh = pages.flatMap((p) => makeChunks(id, name, p.text, p.page));
    if (!fresh.length) throw new Error(`${name}: no text found`);
    setDocs((d) => [...d, { id, name, chunks: fresh.length, pages: pages[0]?.page ? pages.length : undefined }]);
    setChunks((c) => [...c, ...fresh]);
    void embedNew(fresh);
    return fresh;
  }, [embedNew]);

  const onFiles = async (files: FileList | File[]) => {
    setError(""); setBusyDocs(true);
    for (const f of Array.from(files)) {
      try { await addDoc(f.name, await parseFile(f)); } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    }
    setBusyDocs(false);
  };
  const removeDoc = (id: string) => {
    setDocs((d) => d.filter((x) => x.id !== id));
    setChunks((c) => c.filter((x) => x.docId !== id));
  };

  const retrieve = useCallback(async (question: string, k = 4, pool: Chunk[] = chunks): Promise<Scored[]> => {
    const lex = bm25(pool, question, k + 2);
    if (useEmb && vecs.current.size) {
      try {
        const [qv] = await embedTexts([question]);
        return fuse(lex, semantic(pool, vecs.current, qv, k + 2), k);
      } catch { /* fall through to BM25 */ }
    }
    return lex.slice(0, k);
  }, [chunks, useEmb]);

  const patch = (id: number, p: Partial<Turn>) => setTurns((t) => t.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const ask = async (question: string, pool: Chunk[] = chunks, sample = hasSample) => {
    question = question.trim();
    if (!question) return;
    setQ("");
    const id = nextId();
    if (!pool.length) {
      setTurns((t) => [...t, { id, q: question, a: "", sources: [], state: "error", note: "Add a document first — upload a PDF/TXT/MD file or load the sample." }]);
      return;
    }
    setTurns((t) => [...t, { id, q: question, a: "", sources: [], state: "streaming" }]);
    const ctl = new AbortController();
    abort.current = ctl;
    try {
      if (ai.mode === "demo") {
        const rec = sample ? findRecorded(question) : undefined;
        if (rec) {
          const sources: Scored[] = [];
          for (const a of rec.anchors) {
            const c = pool.find((x) => x.text.toLowerCase().includes(a.toLowerCase()));
            if (c && !sources.some((s) => s.chunk.id === c.id)) sources.push({ chunk: c, score: 1 });
          }
          patch(id, { sources });
          const words = rec.answer.split(/(\s+)/);
          let acc = "";
          for (const w of words) {
            if (ctl.signal.aborted) break;
            acc += w; patch(id, { a: acc });
            await new Promise((r) => setTimeout(r, 18));
          }
          patch(id, { state: "done", note: "Pre-recorded demo answer on the sample document. Switch to “Use my own key” for live answers on any document." });
        } else {
          const hits = await retrieve(question, 4, pool);
          patch(id, {
            sources: hits, state: "done",
            a: hits.length ? "Demo mode can only replay recorded answers for the sample document, so here are the most relevant passages instead. Use your own API key for generated, cited answers on any document." : "No relevant passage found in the loaded documents.",
          });
        }
        return;
      }
      if (!ai.config) { patch(id, { state: "error", note: "Enter your API key in the AI mode panel (or switch back to Demo mode)." }); return; }
      const hits = await retrieve(question, 4, pool);
      if (!hits.length) { patch(id, { state: "done", a: "I couldn't find anything relevant to that in the loaded documents.", sources: [] }); return; }
      patch(id, { sources: hits });
      const history = turns.filter((t) => t.state === "done" && t.a).map((t) => ({ q: t.q, a: t.a }));
      let acc = "";
      for await (const d of streamChat(ai.config, buildMessages(question, hits, history), ctl.signal)) { acc += d; patch(id, { a: acc }); }
      patch(id, { state: "done" });
    } catch (e) {
      if (ctl.signal.aborted) patch(id, { state: "done" });
      else patch(id, { state: "error", note: e instanceof Error ? e.message : "Request failed" });
    } finally { abort.current = null; }
  };

  const loadSample = async () => { setError(""); if (hasSample) return chunks; const f = await addDoc(SAMPLE_NAME, [{ text: SAMPLE_DOC }]); return [...chunks, ...f]; };

  const [drag, setDrag] = useState(false);
  const totalChunks = useMemo(() => chunks.length, [chunks]);

  return (
    <div className="grid min-w-0 gap-6 [overflow-wrap:anywhere] lg:grid-cols-[340px_1fr]">
      <aside className="min-w-0 space-y-4">
        <AIModePanel />
        <Card className="space-y-3 p-4">
          <h2 className="text-sm font-semibold">Documents</h2>
          <label
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); void onFiles(e.dataTransfer.files); }}
            className={cn("flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 border-dashed p-5 text-center text-sm focus-within:outline-2", drag ? "border-primary bg-primary/5" : "border-border hover:bg-muted")}>
            <span className="font-medium">Drop files or click to upload</span>
            <span className="text-xs text-muted-foreground">PDF, TXT or MD · up to 15 MB · parsed locally</span>
            <input data-testid="file-input" type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => e.target.files && void onFiles(e.target.files)} />
          </label>
          <Button variant="outline" className="w-full" onClick={loadSample} disabled={hasSample}>Load sample document</Button>
          {busyDocs && <p role="status" className="text-xs text-muted-foreground">Reading files…</p>}
          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <ul className="space-y-1.5" aria-label="Loaded documents">
            {docs.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                <span className="min-w-0 truncate" title={d.name}>{d.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <Badge>{d.chunks} {d.chunks === 1 ? "passage" : "passages"}</Badge>
                  <button aria-label={`Remove ${d.name}`} onClick={() => removeDoc(d.id)} className="inline-flex h-8 min-w-8 items-center justify-center rounded px-1 text-muted-foreground hover:text-foreground">✕</button>
                </span>
              </li>
            ))}
          </ul>
          <label className="-mx-2 flex min-h-11 cursor-pointer items-start gap-3 rounded-md px-2 py-2.5 text-xs text-muted-foreground">
            <input type="checkbox" checked={useEmb} onChange={(e) => setUseEmb(e.target.checked)} className="size-6 shrink-0 cursor-pointer accent-[var(--primary)]" />
            <span>Semantic search: embed passages in your browser (downloads a ~23 MB open model once). Off = keyword search.</span>
          </label>
          {embStatus && totalChunks > 0 && <p role="status" className="text-xs text-muted-foreground">{embStatus}</p>}
        </Card>
      </aside>

      <section aria-label="Chat" className="flex min-h-[28rem] min-w-0 flex-col">
        <h1 className="sr-only">Chat with your documents</h1>
        <div className="flex-1 space-y-6" aria-live="polite">
          {!turns.length && (
            <Card className="space-y-3">
              <p className="text-2xl font-bold tracking-tight" aria-hidden="true">Chat with your documents</p>
              <p className="text-muted-foreground">Upload a PDF, text or Markdown file and ask questions. Answers stream with numbered citations and the supporting passage highlighted. Parsing, chunking and retrieval run in your browser.</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>Load the sample document (or upload your own).</li>
                <li>Ask a question — try one below.</li>
                <li>Click a citation number to jump to its source.</li>
              </ol>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED.map((s) => (
                  <Button key={s} variant="outline" className="h-auto whitespace-normal text-left" onClick={async () => { const p = await loadSample(); void ask(s, p, true); }}>{s}</Button>
                ))}
              </div>
            </Card>
          )}
          {turns.map((t) => (
            <article key={t.id} className="space-y-3" aria-label="Question and answer">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground">{t.q}</p>
              <Card className="space-y-3">
                {t.a ? <Answer text={t.a} onCite={(n) => patch(t.id, { active: n })} /> : t.state === "streaming" ? <p className="text-sm text-muted-foreground">Searching passages…</p> : null}
                {t.state === "streaming" && t.a && <span className="inline-block h-4 w-1 animate-pulse bg-foreground align-middle" aria-hidden />}
                {t.note && <p role={t.state === "error" ? "alert" : undefined} className={cn("text-xs", t.state === "error" ? "text-red-600 dark:text-red-400" : "text-muted-foreground")}>{t.note}</p>}
                {t.sources.length > 0 && (
                  <div className="space-y-2 border-t border-border pt-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sources</h3>
                    {t.sources.map((s, i) => {
                      const n = i + 1;
                      const cited = citedNumbers(t.a, t.sources.length).includes(n);
                      const marks = highlightSentences(s.chunk.text, `${t.q} ${t.a}`);
                      return (
                        <div key={s.chunk.id} id={`src-${t.id}-${n}`}
                          className={cn("rounded-lg border p-3 text-sm", t.active === n ? "border-primary ring-2 ring-primary/30" : "border-border", !cited && t.a && "opacity-70")}>
                          <p className="mb-1 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span className="rounded bg-primary/15 px-1.5 font-semibold text-primary">{n}</span>
                            {s.chunk.docName}{s.chunk.page ? ` · p.${s.chunk.page}` : ""}
                          </p>
                          <p className="whitespace-pre-line leading-relaxed"><Passage text={s.chunk.text} marks={marks} /></p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </article>
          ))}
          <div ref={endRef} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="sticky bottom-0 mt-6 flex gap-2 bg-background pb-2 pt-2">
          <label htmlFor="q" className="sr-only">Ask a question about your documents</label>
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={docs.length ? "Ask about your documents…" : "Load a document, then ask…"}
            className="min-w-0 flex-1 rounded-lg border border-border bg-card px-4 py-2.5 text-sm" />
          {turns.some((t) => t.state === "streaming") ? <Button type="button" variant="outline" onClick={() => abort.current?.abort()}>Stop</Button> : <Button type="submit" disabled={!q.trim()}>Ask</Button>}
        </form>
      </section>
    </div>
  );
}
