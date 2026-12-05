"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/kit/ui";
import { Answer, Passage } from "@/components/answer";
import { EvidencePanel } from "@/components/evidence-panel";
import { ScopeBar } from "@/components/app/scope-bar";
import { Guide, Shelf } from "@/components/app/shelf";
import { shortDoc } from "@/lib/analytics";
import { useToast } from "@/components/app/toast";
import { Empty, ago } from "@/components/kit/ui2";
import { IconRefresh, IconStop } from "@/components/kit/icons";
import { download } from "@/components/dialogs";
import { highlightSentences } from "@/lib/retrieve";
import { citedNumbers } from "@/lib/prompt";
import { chatToMarkdown } from "@/lib/share";
import { SUGGESTED } from "@/lib/demo";
import { logActivity, useWS } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/cn";
import type { Confidence } from "@/lib/types";

const LEVEL: Record<Confidence["level"], string> = { high: "text-accent", medium: "text-warn", low: "text-danger", none: "text-danger" };
const LABEL: Record<Confidence["level"], string> = { high: "High", medium: "Medium", low: "Low", none: "None" };
const tb = "min-h-11 px-3";
const seg = "min-h-11 !rounded-none !border-0 px-3";
const shortLevel = (t: { notFound?: boolean; confidence?: Confidence }) => (t.notFound ? "Not found" : t.confidence ? `${LABEL[t.confidence.level]} confidence` : "Answered");

export function ReadingRoom() {
  const w = useWorkspace();
  const { unselected, turns, docs, streaming, ask, stop, regenerate, resend, patch, docFor, setModal, ai, scope, comparing } = w;
  const { toast } = useToast();
  const showEv = useWS()?.settings.showEvidence !== false;
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [filters, setFilters] = useState(false);
  const [printing, setPrinting] = useState(false);
  const newest = turns[turns.length - 1]?.id ?? 0;
  const seen = useRef(newest);
  // A new question lands directly under the ask box: bring its heading to the top and leave it there while the answer arrives.
  useEffect(() => {
    if (newest > seen.current) document.getElementById(`turn-${newest}`)?.scrollIntoView?.({ block: "start" });
    seen.current = newest;
  }, [newest]);
  useEffect(() => {
    const on = () => flushSync(() => setPrinting(true)), off = () => setPrinting(false);
    window.addEventListener("beforeprint", on); window.addEventListener("afterprint", off);
    return () => { window.removeEventListener("beforeprint", on); window.removeEventListener("afterprint", off); };
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(location.search).get("q");
    if (p) { history.replaceState(null, "", location.pathname); void ask(p); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !document.querySelector("dialog[open]")) { const v = (document.getElementById("q") as HTMLInputElement | null)?.value.trim(); if (v) { e.preventDefault(); setQ(""); void ask(v); } } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  });
  const send = (text: string) => { setQ(""); setEditing(null); void ask(text); };
  const runSample = async (s: string) => { const added = await w.loadSamples(); void added; send(s); };

  const searching = docs.filter((d) => !unselected.has(d.id) && (!scope || d.folder === scope)).length;

  return (
    <div className="xl:grid xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-8 print:block">
      <Shelf />
      <div className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="serif mr-auto text-2xl font-semibold tracking-tight">Ask your documents</h1>
        <Guide />
        {turns.length > 0 ? <div role="group" aria-label="Conversation actions" className="flex divide-x divide-border overflow-hidden rounded-lg border border-border bg-card print:hidden">
          <Button variant="ghost" className={seg} aria-label="Export Markdown" onClick={() => { download("docuchat-chat.md", chatToMarkdown(turns), "text/markdown"); logActivity("exported the chat to Markdown", "Ask", "export"); toast("Markdown downloaded."); }}>Export</Button>
          <Button variant="ghost" className={seg} aria-label="Print / PDF" onClick={() => window.print()}>Print</Button>
          <Button variant="ghost" className={seg} onClick={() => setModal({ k: "share" })}>Share</Button>
          <Button variant="ghost" className={seg} aria-label="Clear chat" onClick={() => { const prev = turns; if (streaming) stop(); w.setTurns([]); toast("Chat cleared.", { undo: () => w.setTurns(prev) }); }}>Clear</Button>
        </div> : <Button variant="outline" className={tb} onClick={() => setModal({ k: "share" })}>Import / backup</Button>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(q); }} className="print:hidden">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-foreground/30 bg-card p-1.5 shadow-sm focus-within:border-primary sm:flex-nowrap">
          <label htmlFor="q" className="sr-only">Ask a question about your documents</label>
          <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={docs.length ? (comparing ? "Ask something to compare…" : scope ? `Ask about ${scope}…` : "Ask your documents…") : "Load a document, then ask…"} aria-keyshortcuts="/" autoComplete="off"
            className="serif min-h-12 w-full min-w-0 rounded-lg bg-transparent px-3 text-base sm:w-auto sm:flex-1 sm:text-lg" />
          <Button type="button" variant="ghost" className="mr-auto sm:mr-0" aria-expanded={filters} aria-controls="scope-panel" onClick={() => setFilters(!filters)}>{comparing ? "Comparing 2" : `Sources ${searching}/${docs.length}`}</Button>
          {streaming ? <Button type="button" variant="outline" onClick={stop}><IconStop width={14} height={14} />Stop</Button> : <Button type="submit" className="px-6 disabled:!bg-muted disabled:!text-muted-foreground disabled:!opacity-100" disabled={!q.trim()}>Ask</Button>}
        </div>
        {filters && <div id="scope-panel" role="region" aria-label="Search scope" onKeyDown={(e) => e.key === "Escape" && setFilters(false)} className="rise mt-2 rounded-xl border border-border bg-card p-3 shadow-lg"><ScopeBar /></div>}
      </form>
      <p className="mt-2 text-xs text-muted-foreground print:hidden">{ai.mode === "demo" ? "Demo mode: recorded or quoted answers, no AI model." : "Your own key: generated answers."} Every claim links to the passage behind it.</p>
      <p className="mb-4 hidden print:block">DocuChat conversation, printed {new Date().toLocaleDateString()}</p>
      <div className="mt-6 flex flex-col gap-6" aria-live="polite">
        {!turns.length && (docs.length === 0
          ? <Empty title="Add a document to start" body="Upload a PDF, Word file, CSV or text, import a web page, or load the three sample documents. Everything stays in this browser."
              action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => void w.loadSamples()}>Load sample documents</Button><Link href="/workspace/library/?add=1" className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted">Upload files</Link></div>} />
          : (
            <div className="space-y-3">
              <h2 className="serif text-xl font-semibold">Try one of these</h2>
              <div className="flex flex-wrap gap-2">{SUGGESTED.map((s) => <Button key={s} variant="outline" className="h-auto whitespace-normal text-left" onClick={() => void runSample(s)}>{s}</Button>)}</div>
            </div>
          ))}
        {turns.map((t, ti) => ({ t, ti })).reverse().map(({ t, ti }) => {
          const folded = !printing && ti !== turns.length - 1 && !open.has(t.id) && t.state !== "streaming";
          const flip = () => setOpen((s) => { const n = new Set(s); if (!n.delete(t.id)) n.add(t.id); return n; });
          if (folded) return (
            <article key={t.id} id={`turn-${t.id}`} aria-label="Earlier question" className="-mt-4 border-t border-border">
              <button type="button" aria-expanded={false} onClick={flip} className="group flex min-h-14 w-full flex-wrap items-baseline justify-between gap-x-4 py-3 text-left">
                <span className="serif text-lg leading-snug group-hover:underline">{t.q}</span>
                <span className="text-xs text-muted-foreground">{shortLevel(t)}{t.sources[0] && !t.notFound ? ` · ${shortDoc(t.sources[0].chunk.docName)}` : ""}{t.at ? ` · ${ago(t.at)}` : ""}</span>
              </button>
            </article>
          );
          return (
          <article key={t.id} id={`turn-${t.id}`} className="scroll-mt-20 space-y-3" aria-label="Question and answer">
            {editing?.id === t.id ? (
              <form className="ml-auto flex max-w-[95%] gap-2 print:hidden" onSubmit={(e) => { e.preventDefault(); const text = editing.text; setEditing(null); resend(t, text); }}>
                <label htmlFor={`edit-${t.id}`} className="sr-only">Edit your question</label>
                <input id={`edit-${t.id}`} autoFocus value={editing.text} onChange={(e) => setEditing({ id: t.id, text: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setEditing(null)} className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm" />
                <Button type="submit" disabled={!editing.text.trim()}>Re-run</Button>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              </form>
            ) : (
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 pt-1">
                <div className="min-w-0"><p className="kicker mb-1">Question {ti + 1}{ti !== turns.length - 1 && <button type="button" aria-expanded onClick={flip} className="ml-2 min-h-11 px-1 underline print:hidden">Fold</button>}</p><h2 className="serif text-xl font-medium leading-snug sm:text-[1.75rem]"><span className="question">{t.q}</span></h2></div>
                {!streaming && <button type="button" onClick={() => setEditing({ id: t.id, text: t.q })} aria-label={`Edit and resend: ${t.q}`} title="Edit and re-run (replaces this and later answers)" className="min-h-11 rounded px-2 text-xs text-muted-foreground underline print:hidden">Edit &amp; resend</button>}
              </div>
            )}
            <div className={cn("grid gap-5", t.sources.length > 0 && "lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-8 print:block")}>
              <div className="min-w-0 space-y-4">
              {t.compare && <p className="text-xs font-medium text-muted-foreground">Comparing “{t.compare.a}” with “{t.compare.b}”</p>}
              {t.a ? <Answer text={t.a} onCite={(n) => { patch(t.id, { active: n }); document.getElementById(`src-${t.id}-${n}`)?.scrollIntoView?.({ block: "nearest" }); }} /> : t.state === "streaming" ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><span className="size-2 animate-pulse rounded-full bg-primary" aria-hidden />Searching passages…</p> : null}
              {t.state === "streaming" && t.a && <span className="inline-block h-4 w-1 animate-pulse bg-foreground align-middle" aria-hidden />}
              {t.stopped && <p className="text-xs text-muted-foreground">Generation stopped.</p>}
              {t.notFound && <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground"><strong>Not found in the selected documents.</strong> No answer was generated, so nothing is made up.</p>}
              {t.confidence && !t.notFound && t.state !== "streaming" && (
                <p className="text-xs text-muted-foreground" data-testid="confidence">
                  Retrieval confidence: <strong className={LEVEL[t.confidence.level]}>{LABEL[t.confidence.level]}</strong> ({Math.round(t.confidence.coverage * 100)}% of your question’s terms found in the top passages{t.confidence.level === "low" ? ", check the sources" : ""})
                </p>
              )}
              {t.note && <p role={t.state === "error" ? "alert" : undefined} className={cn("text-xs", t.state === "error" ? "text-red-700 dark:text-red-300" : "text-muted-foreground")}>{t.note}</p>}
              {t.state === "error" && !streaming && <Button variant="outline" className={tb} onClick={() => regenerate(t)}><IconRefresh />Retry</Button>}
              {(showEv) && <EvidencePanel turn={t} />}
              {t.state !== "streaming" && ti === turns.length - 1 && (
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <Button variant="outline" className={tb} onClick={() => regenerate(t)}><IconRefresh />Regenerate</Button>
                  {t.a && <Button variant="ghost" className={tb} onClick={async () => { try { await navigator.clipboard.writeText(t.a); toast("Answer copied."); } catch { toast("Copy failed. Select the text and copy it.", { tone: "error" }); } }}>Copy answer</Button>}
                </div>
              )}
              {t.state !== "streaming" && ti === turns.length - 1 && t.followUps && t.followUps.length > 0 && (
                <div className="space-y-2 print:hidden">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Suggested follow-ups <span className="font-normal normal-case">({ai.mode === "byok" ? "AI-suggested" : "from the document outline"})</span></h3>
                  <div className="flex flex-wrap gap-2">{t.followUps.map((f) => <Button key={f} variant="outline" className="h-auto whitespace-normal text-left" onClick={() => send(f)}>{f}</Button>)}</div>
                </div>
              )}
              </div>
              {t.sources.length > 0 && (
                <aside aria-label="Sources in the margin" className="min-w-0 space-y-4 border-t border-border pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                  <h3 className="kicker">{t.notFound ? "Closest passages (low relevance)" : "Sources"}</h3>
                  {t.sources.map((s, i) => {
                    const n = i + 1, cited = citedNumbers(t.a, t.sources.length).includes(n), marks = highlightSentences(s.chunk.text, `${t.q} ${t.a}`);
                    return (
                      <div key={s.chunk.id} id={`src-${t.id}-${n}`} className={cn("break-inside-avoid border-l-2 py-0.5 pl-3 text-sm", t.active === n ? "border-primary bg-primary/10" : cited || !t.a || t.notFound ? "border-hl" : "border-dashed border-border")}>
                        <p className="mb-1 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                          <span className="rounded bg-primary/15 px-1.5 font-semibold text-primary">{n}</span>
                          <span className="min-w-0">{shortDoc(s.chunk.docName)}{s.chunk.page ? ` · p.${s.chunk.page}` : ""}</span>
                          {docFor(s.chunk.docId) && <button type="button" onClick={() => setModal({ k: "source", docId: s.chunk.docId, page: s.chunk.page, passage: s.chunk.text, context: `${t.q} ${t.a}` })} aria-label={`Open source ${n} in the document`} className="-my-2 ml-auto min-h-11 rounded px-1 text-primary underline print:hidden">View in document</button>}
                        </p>
                        <p className="serif line-clamp-[9] whitespace-pre-line leading-relaxed text-muted-foreground print:line-clamp-none"><Passage text={s.chunk.text.replace(/^#+\s*/gm, "")} marks={marks} /></p>
                      </div>
                    );
                  })}
                </aside>
              )}
            </div>
          </article>
          );
        })}
      </div>
      </div>
    </div>
  );
}
