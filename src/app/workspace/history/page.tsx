"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, Card } from "@/components/kit/ui";
import { Empty, PageHeader, Skeleton, ago, field } from "@/components/kit/ui2";
import { IconCheck } from "@/components/kit/icons";
import { NDownload, NTrash } from "@/components/kit/nav-icons";
import { Answer } from "@/components/answer";
import { download } from "@/components/dialogs";
import { useToast } from "@/components/app/toast";
import { logActivity } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/cn";

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export default function HistoryPage() {
  const { turns, setTurns, ready } = useWorkspace();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [level, setLevel] = useState("");
  const [sort, setSort] = useState("new");
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [open, setOpen] = useState<number | null>(null);
  const rows = useMemo(() => {
    const r = turns.filter((t) => (!level || (level === "none" ? t.notFound : t.confidence?.level === level && !t.notFound)) && (!text || (t.q + " " + t.a).toLowerCase().includes(text.toLowerCase())));
    const rank = { high: 3, medium: 2, low: 1, none: 0 } as const;
    return r.sort((a, b) => sort === "old" ? a.id - b.id : sort === "conf" ? rank[b.confidence?.level ?? "none"] - rank[a.confidence?.level ?? "none"] : b.id - a.id);
  }, [turns, text, level, sort]);
  const allOn = rows.length > 0 && rows.every((t) => sel.has(t.id));
  const cb = (on: boolean, label: string, onChange: () => void) => (
    <span className="relative flex size-6 shrink-0 items-center justify-center"><input type="checkbox" aria-label={label} checked={on} onChange={onChange} className="peer absolute -inset-2.5 m-0 size-11 cursor-pointer opacity-0" /><span aria-hidden className="flex size-6 items-center justify-center rounded-md border-2 border-foreground/50 bg-card text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"><IconCheck width={16} height={16} strokeWidth={2.4} /></span></span>
  );
  const exportCsv = () => {
    download("docuchat-history.csv", ["asked,question,answer,confidence,sources", ...rows.map((t) => [t.at ? new Date(t.at).toISOString() : "", t.q, t.a, t.notFound ? "not found" : t.confidence?.level ?? "", [...new Set(t.sources.map((s) => s.chunk.docName))].join("; ")].map(csvCell).join(","))].join("\n"), "text/csv");
    logActivity("exported history to CSV", `${rows.length} questions`, "export"); toast("History CSV downloaded.");
  };
  return (
    <div>
      <PageHeader title="History" sub="Every question you have asked, with its answer and confidence. Search, filter, export or clean up." actions={<Link href="/workspace/ask/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/85">New question</Link>} />
      {!ready ? <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-24" /></div> : turns.length === 0 ? (
        <Empty title="No questions yet" body="Questions you ask appear here with their answers, so you can find, export or re-run them later." action={<Link href="/workspace/ask/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Ask the first question</Link>} />
      ) : (
        <>
          <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <div><label htmlFor="h-s" className="sr-only">Search history</label><input id="h-s" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search questions and answers…" className={field} /></div>
            <div><label htmlFor="h-l" className="sr-only">Confidence</label><select id="h-l" value={level} onChange={(e) => setLevel(e.target.value)} className={field}><option value="">Any confidence</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option><option value="none">Not found</option></select></div>
            <div><label htmlFor="h-o" className="sr-only">Sort</label><select id="h-o" value={sort} onChange={(e) => setSort(e.target.value)} className={field}><option value="new">Newest first</option><option value="old">Oldest first</option><option value="conf">Highest confidence</option></select></div>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm" role="toolbar" aria-label="Bulk actions">
            <label className="flex min-h-11 items-center gap-2">{cb(allOn, "Select all shown", () => setSel(allOn ? new Set() : new Set(rows.map((t) => t.id))))}<span className="text-muted-foreground">{sel.size ? `${sel.size} selected` : `${rows.length} question${rows.length === 1 ? "" : "s"}`}</span></label>
            {sel.size > 0 && <Button variant="outline" className="text-danger" onClick={() => { const prev = turns; setTurns(turns.filter((t) => !sel.has(t.id))); toast(`Deleted ${sel.size} question${sel.size === 1 ? "" : "s"}.`, { undo: () => setTurns(prev) }); setSel(new Set()); }}><NTrash width={16} height={16} />Delete</Button>}
            <Button variant="ghost" className="ml-auto" onClick={exportCsv}><NDownload width={16} height={16} />Export CSV</Button>
          </div>
          {rows.length === 0 ? <Empty title="Nothing matches" body="Change the search or confidence filter." action={<Button variant="outline" onClick={() => { setText(""); setLevel(""); }}>Clear filters</Button>} /> : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {rows.map((t) => (
                <li key={t.id} className="px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    {cb(sel.has(t.id), `Select: ${t.q}`, () => setSel((s) => { const n = new Set(s); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); return n; }))}
                    <button type="button" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)} className="min-h-11 min-w-0 flex-1 text-left"><span className="serif block truncate text-base">{t.q}</span><span className="block text-xs text-muted-foreground">{t.at ? ago(t.at) : "earlier"} · {[...new Set(t.sources.map((s) => s.chunk.docName))].length} document{[...new Set(t.sources.map((s) => s.chunk.docName))].length === 1 ? "" : "s"}</span></button>
                    <span className={cn("shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-medium", t.notFound ? "bg-hl/40" : "bg-muted")}>{t.notFound ? "not found" : (t.confidence?.level ?? t.state)}</span>
                  </div>
                  {open === t.id && <Card className="mt-2 space-y-2 !p-3"><Answer text={t.a || t.note || "No answer was recorded."} />
                    <Link href={`/workspace/ask/?q=${encodeURIComponent(t.q)}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Ask again</Link></Card>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
