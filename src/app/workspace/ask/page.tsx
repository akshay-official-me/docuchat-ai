"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Card } from "@/components/kit/ui";
import { Answer, Passage } from "@/components/answer";
import { EvidencePanel } from "@/components/evidence-panel";
import { ScopeBar } from "@/components/app/scope-bar";
import { useToast } from "@/components/app/toast";
import { PageHeader, Empty } from "@/components/kit/ui2";
import { HeroArt, IconRefresh, IconStop } from "@/components/kit/icons";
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

export default function AskPage() {
  const w = useWorkspace();
  const { turns, docs, streaming, ask, stop, regenerate, resend, patch, docFor, setModal, ai, scope, comparing } = w;
  const { toast } = useToast();
  const showEv = useWS()?.settings.showEvidence !== false;
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<{ id: number; text: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastText = turns[turns.length - 1]?.a;
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [turns.length, lastText]);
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

  return (
    <div className="flex min-h-[calc(100dvh-9rem)] flex-col">
      <PageHeader title="Ask your documents" sub="Answers quote the passage behind each claim. If the documents do not cover it, the answer says so."
        actions={turns.length > 0 ? <>
          <Button variant="outline" className={tb} onClick={() => { download("docuchat-chat.md", chatToMarkdown(turns), "text/markdown"); logActivity("exported the chat to Markdown", "Ask", "export"); toast("Markdown downloaded."); }}>Export Markdown</Button>
          <Button variant="outline" className={tb} onClick={() => window.print()}>Print / PDF</Button>
          <Button variant="outline" className={tb} onClick={() => setModal({ k: "share" })}>Share</Button>
          <Button variant="outline" className={tb} onClick={() => { const prev = turns; if (streaming) stop(); w.setTurns([]); toast("Chat cleared.", { undo: () => w.setTurns(prev) }); }}>Clear chat</Button>
        </> : <Button variant="outline" className={tb} onClick={() => setModal({ k: "share" })}>Import / backup</Button>} />
      <ScopeBar />
      <p className="mb-4 hidden print:block">DocuChat conversation, printed {new Date().toLocaleDateString()}</p>
      <div className="flex-1 space-y-6" aria-live="polite">
        {!turns.length && (docs.length === 0
          ? <Empty title="Add a document to start" body="Upload a PDF, Word file, CSV or text, import a web page, or load the three sample documents. Everything stays in this browser."
              action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => void w.loadSamples()}>Load sample documents</Button><Link href="/workspace/library/?add=1" className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted">Upload files</Link></div>} />
          : (
            <Card className="space-y-4 overflow-hidden">
              <div className="grid items-center gap-5 sm:grid-cols-[1fr_14rem]">
                <div className="space-y-2"><p className="kicker">{ai.mode === "demo" ? "Demo mode · extractive answers, no key needed" : "Your own key · generated answers"}</p>
                  <h2 className="serif text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">What would you like to know<span className="text-primary">?</span></h2>
                  <p className="text-sm text-muted-foreground">Searching {docs.length} document{docs.length === 1 ? "" : "s"}{scope ? ` in ${scope}` : ""}. Click a numbered citation to open the source.</p></div>
                <HeroArt className="mx-auto w-full max-w-56" />
              </div>
              <div className="flex flex-wrap gap-2">{SUGGESTED.map((s) => <Button key={s} variant="outline" className="h-auto whitespace-normal text-left" onClick={() => void runSample(s)}>{s}</Button>)}</div>
            </Card>
          ))}
        {turns.map((t, ti) => (
          <article key={t.id} className="space-y-3" aria-label="Question and answer">
            {editing?.id === t.id ? (
              <form className="ml-auto flex max-w-[95%] gap-2 print:hidden" onSubmit={(e) => { e.preventDefault(); const text = editing.text; setEditing(null); resend(t, text); }}>
                <label htmlFor={`edit-${t.id}`} className="sr-only">Edit your question</label>
                <input id={`edit-${t.id}`} autoFocus value={editing.text} onChange={(e) => setEditing({ id: t.id, text: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setEditing(null)} className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm" />
                <Button type="submit" disabled={!editing.text.trim()}>Re-run</Button>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              </form>
            ) : (
              <div className="flex flex-col items-end">
                <p className="serif w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-base text-primary-foreground">{t.q}</p>
                {!streaming && <button type="button" onClick={() => setEditing({ id: t.id, text: t.q })} aria-label={`Edit and resend: ${t.q}`} title="Edit and re-run (replaces this and later answers)" className="min-h-11 rounded px-2 text-xs text-muted-foreground underline print:hidden">Edit &amp; resend</button>}
              </div>
            )}
            <Card className="space-y-3 border-l-4 border-l-primary">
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
              {t.sources.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t.notFound ? "Closest passages (low relevance)" : "Sources"}</h3>
                  {t.sources.map((s, i) => {
                    const n = i + 1, cited = citedNumbers(t.a, t.sources.length).includes(n), marks = highlightSentences(s.chunk.text, `${t.q} ${t.a}`);
                    return (
                      <div key={s.chunk.id} id={`src-${t.id}-${n}`} className={cn("break-inside-avoid rounded-lg border p-3 text-sm", t.active === n ? "border-primary ring-2 ring-primary/30" : "border-border", !cited && t.a && !t.notFound && "opacity-70")}>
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
                  {t.a && <Button variant="ghost" className={tb} onClick={async () => { try { await navigator.clipboard.writeText(t.a); toast("Answer copied."); } catch { toast("Copy failed. Select the text and copy it.", { tone: "error" }); } }}>Copy answer</Button>}
                </div>
              )}
              {t.state !== "streaming" && ti === turns.length - 1 && t.followUps && t.followUps.length > 0 && (
                <div className="space-y-2 print:hidden">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Suggested follow-ups <span className="font-normal normal-case">({ai.mode === "byok" ? "AI-suggested" : "from the document outline"})</span></h3>
                  <div className="flex flex-wrap gap-2">{t.followUps.map((f) => <Button key={f} variant="outline" className="h-auto whitespace-normal text-left" onClick={() => send(f)}>{f}</Button>)}</div>
                </div>
              )}
            </Card>
          </article>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(q); }} className="sticky bottom-0 z-10 mt-6 flex gap-2 border-t border-border bg-background pb-2 pt-3 print:hidden">
        <label htmlFor="q" className="sr-only">Ask a question about your documents</label>
        <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder={docs.length ? (comparing ? "Ask something to compare…" : scope ? `Ask about ${scope}…  ( / )` : "Ask about your documents…  ( / )") : "Load a document, then ask…"} aria-keyshortcuts="/" autoComplete="off"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-4 py-2.5 text-sm" />
        {streaming ? <Button type="button" variant="outline" onClick={stop}><IconStop width={14} height={14} />Stop</Button> : <Button type="submit" disabled={!q.trim()}>Ask</Button>}
      </form>
    </div>
  );
}
