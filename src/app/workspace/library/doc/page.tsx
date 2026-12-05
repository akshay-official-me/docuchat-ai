"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Badge, Button, Card } from "@/components/kit/ui";
import { Empty, PageHeader, Skeleton, ago, field } from "@/components/kit/ui2";
import { useToast } from "@/components/app/toast";
import { logActivity } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";
import * as db from "@/lib/db";
import { blocks, docTitle } from "@/lib/doc-text";

function Detail() {
  const id = useSearchParams().get("id") ?? "";
  const w = useWorkspace();
  const router = useRouter();
  const { toast } = useToast();
  const d = w.docFor(id);
  const [tagText, setTagText] = useState("");
  if (!w.ready) return <Skeleton className="h-64" />;
  if (!d) return <Empty title="Document not found" body="It may have been deleted, or this link points to another browser's library." action={<Link href="/workspace/library/" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Back to library</Link>} />;
  const words = d.pages.reduce((a, p) => a + p.text.split(/\s+/).length, 0);
  const askOnly = () => { w.selectMany(w.docs.map((x) => x.id), false); w.selectMany([d.id], true); router.push("/workspace/ask/"); toast(`Ask is now limited to ${d.name}.`); };
  return (
    <div>
      <PageHeader title={docTitle(d.name, d.pages[0]?.text)} sub={`${d.name} · ${w.counts[d.id] ?? 0} passages · ${words.toLocaleString()} words · ${d.pages.length} page${d.pages.length === 1 ? "" : "s"} · added ${ago(d.addedAt)}${d.origin ? ` · from ${d.origin}` : ""}`}
        actions={<><Button onClick={askOnly}>Ask only this document</Button><Button variant="outline" onClick={() => w.setModal({ k: "summary", id: d.id })}>Summary &amp; FAQ</Button>
          <Button variant="outline" className="text-danger" onClick={() => { const copy = d; w.removeDoc(d.id); router.push("/workspace/library/"); toast("Document deleted.", { undo: () => { void db.putDoc(copy); w.setDocs((c) => [...c, copy]); logActivity("restored", copy.name, "doc"); } }); }}>Delete</Button></>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card className="min-w-0 space-y-4">
          <h2 className="text-sm font-semibold">Text as the assistant reads it</h2>
          {d.pages.slice(0, 40).map((p, i) => <section key={i}>{d.pages.length > 1 && <p className="kicker mb-1">Page {p.page ?? i + 1}</p>}<div className="max-w-prose space-y-3">{blocks(p.text.slice(0, 6000)).filter((b, j) => !(i === 0 && j === 0 && b.h === 1)).map((b, j) => b.h === 0 ? <p key={j} className="whitespace-pre-line text-sm leading-relaxed">{b.text}</p> : b.h === 1 ? <h3 key={j} className="serif text-2xl font-semibold">{b.text}</h3> : <h3 key={j} className="serif border-t border-border pt-3 text-lg font-semibold">{b.text}</h3>)}{p.text.length > 6000 && <p className="text-sm text-muted-foreground">…</p>}</div></section>)}
        </Card>
        <Card className="h-fit space-y-4">
          <div><label htmlFor="d-name" className="block text-xs font-medium text-muted-foreground">Name</label><input id="d-name" defaultValue={d.name} className={field} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== d.name) { w.updateDoc(d.id, { name: v }); logActivity("renamed", `${d.name} to ${v}`, "doc"); toast("Renamed."); } }} /></div>
          <div><label htmlFor="d-folder" className="block text-xs font-medium text-muted-foreground">Collection</label><input id="d-folder" list="dl-f" defaultValue={d.folder} className={field} onBlur={(e) => { const v = e.target.value.trim(); if (v !== d.folder) { w.updateDoc(d.id, { folder: v }); toast("Collection saved."); } }} /><datalist id="dl-f">{[...new Set(w.docs.map((x) => x.folder).filter(Boolean))].map((f) => <option key={f} value={f} />)}</datalist></div>
          <div><p className="text-xs font-medium text-muted-foreground">Tags</p>
            <div className="mt-1 flex flex-wrap gap-1.5">{d.tags.map((t) => <Badge key={t} className="gap-1">#{t}<button type="button" aria-label={`Remove tag ${t}`} onClick={() => w.updateDoc(d.id, { tags: d.tags.filter((x) => x !== t) })} className="inline-flex size-6 items-center justify-center rounded hover:bg-border">×</button></Badge>)}{!d.tags.length && <span className="text-xs text-muted-foreground">No tags yet</span>}</div>
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = tagText.trim().toLowerCase().replace(/^#/, ""); if (t && !d.tags.includes(t)) { w.updateDoc(d.id, { tags: [...d.tags, t] }); logActivity("tagged", `${d.name} #${t}`, "doc"); } setTagText(""); }}>
              <label htmlFor="d-tag" className="sr-only">Add a tag</label><input id="d-tag" value={tagText} onChange={(e) => setTagText(e.target.value)} placeholder="Add a tag" className={field + " min-w-0 flex-1"} /><Button type="submit" variant="outline" className="shrink-0 whitespace-nowrap">Add</Button></form></div>
        </Card>
      </div>
    </div>
  );
}
export default function Page() { return <Suspense fallback={<Skeleton className="h-64" />}><Detail /></Suspense>; }
