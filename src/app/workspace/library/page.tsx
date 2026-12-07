"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button } from "@/components/kit/ui";
import { Empty, PageHeader, Skeleton, ago, field } from "@/components/kit/ui2";
import { IconCheck, IconUpload } from "@/components/kit/icons";
import { NDownload, NTrash } from "@/components/kit/nav-icons";
import { download } from "@/components/dialogs";
import { useToast } from "@/components/app/toast";
import { SAMPLE_NAME } from "@/lib/demo";
import { ACCEPT } from "@/lib/parse";
import { MSA_NAME, SEC_NAME } from "@/lib/seed-docs";
import { logActivity } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/cn";
import type { StoredDoc } from "@/lib/types";
import * as db from "@/lib/db";

type Sort = "added" | "name" | "size";
const words = (d: StoredDoc) => d.pages.reduce((a, p) => a + p.text.split(/\s+/).length, 0);

export default function LibraryPage() {
  const w = useWorkspace();
  const { docs, counts, unselected, toggle, onFiles, busyDocs, error, updateDoc, removeDoc, ready } = w;
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [folder, setFolder] = useState("");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState<Sort>("added");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [drag, setDrag] = useState(false);
  const [more, setMore] = useState(false);
  const [bulk, setBulk] = useState("");
  const drop = useRef<HTMLInputElement>(null);
  useEffect(() => { if (new URLSearchParams(location.search).get("add")) drop.current?.focus(); }, []);

  const folders = useMemo(() => [...new Set(docs.map((d) => d.folder).filter(Boolean))].sort(), [docs]);
  const tags = useMemo(() => [...new Set(docs.flatMap((d) => d.tags))].sort(), [docs]);
  const shown = useMemo(() => docs
    .filter((d) => (!folder || d.folder === folder) && (!tag || d.tags.includes(tag)) && (!text || (d.name + " " + d.tags.join(" ") + " " + d.folder).toLowerCase().includes(text.toLowerCase())))
    .sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "size" ? words(b) - words(a) : b.addedAt - a.addedAt), [docs, folder, tag, text, sort]);
  const allOn = shown.length > 0 && shown.every((d) => sel.has(d.id));
  const missingSample = [SAMPLE_NAME, SEC_NAME, MSA_NAME].some((n) => !docs.some((d) => d.name === n));
  const picked = docs.filter((d) => sel.has(d.id));
  const flip = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const bulkDelete = () => {
    const gone = picked; if (!gone.length) return;
    gone.forEach((d) => removeDoc(d.id)); setSel(new Set());
    toast(`Deleted ${gone.length} document${gone.length === 1 ? "" : "s"}.`, { undo: () => { gone.forEach((d) => { void db.putDoc(d); logActivity("restored", d.name, "doc"); }); w.setDocs((cur) => [...cur, ...gone]); } });
  };
  const cb = (on: boolean, label: string, onChange: () => void) => (
    <span className="relative flex size-6 shrink-0 items-center justify-center"><input type="checkbox" aria-label={label} checked={on} onChange={onChange} className="peer absolute -inset-2.5 m-0 size-11 cursor-pointer opacity-0" /><span aria-hidden className="flex size-6 items-center justify-center rounded-md border-2 border-foreground/50 bg-card text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"><IconCheck width={16} height={16} strokeWidth={2.4} /></span></span>
  );

  return (
    <div>
      <PageHeader title="Library" sub="Everything you can ask about. Files are parsed and stored in this browser, nothing is uploaded."
        actions={<><Button variant="outline" onClick={() => w.setModal({ k: "import" })}>Web page / paste</Button>{ready && missingSample && docs.length > 0 && <Button variant="outline" onClick={() => void w.loadSamples().then((n) => toast(n ? `Added ${n} sample document${n === 1 ? "" : "s"}.` : "Samples are already here."))}>Load samples</Button>}<Button onClick={() => drop.current?.click()}>Upload files</Button></>} />
      <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); void onFiles(e.dataTransfer.files); }}
        className={cn("mb-6 flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed p-6 text-center text-sm focus-within:outline-2 focus-within:outline-ring", drag ? "border-primary bg-primary/5" : "border-border hover:bg-muted")}>
        <IconUpload className="text-primary" /><span className="font-medium">Drop files here or click to upload</span>
        <span className="text-xs text-muted-foreground">PDF, DOCX, CSV, TXT or MD · up to 15 MB each · parsed locally</span>
        <input ref={drop} data-testid="file-input" type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => { if (e.target.files) void onFiles(e.target.files).then(() => toast("Files added to the library.")); e.target.value = ""; }} />
      </label>
      {busyDocs && <p role="status" className="mb-3 text-sm text-muted-foreground">Reading files…</p>}
      {error && <p role="alert" className="mb-3 rounded-lg border border-danger px-3 py-2 text-sm text-danger">{error}</p>}
      {!ready ? <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        : docs.length === 0 ? <Empty title="Your library is empty" body="Add a file above, import a web page, or load the sample handbook, security policy and vendor contract to try the product." action={<Button onClick={() => void w.loadSamples()}>Load sample documents</Button>} />
        : (
        <>
          <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
            <div><label htmlFor="lib-search" className="sr-only">Search documents</label><input id="lib-search" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search names, tags, collections…" className={field} /></div>
            <Button variant="outline" className="sm:hidden" aria-expanded={more} aria-controls="lib-filters" onClick={() => setMore(!more)}>Filter &amp; sort{folder || tag ? " ·" : ""}</Button>
            <div id="lib-filters" className={cn("col-span-2 space-y-2 sm:contents", !more && "hidden")}>
            <div><label htmlFor="lib-folder" className="sr-only">Collection</label><select id="lib-folder" value={folder} onChange={(e) => setFolder(e.target.value)} className={field}><option value="">All collections</option>{folders.map((f) => <option key={f}>{f}</option>)}</select></div>
            <div><label htmlFor="lib-tag" className="sr-only">Tag</label><select id="lib-tag" value={tag} onChange={(e) => setTag(e.target.value)} className={field}><option value="">All tags</option>{tags.map((f) => <option key={f}>{f}</option>)}</select></div>
            <div><label htmlFor="lib-sort" className="sr-only">Sort by</label><select id="lib-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={field}><option value="added">Newest first</option><option value="name">Name A to Z</option><option value="size">Largest first</option></select></div>
            </div>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm" role="toolbar" aria-label="Bulk actions">
            <label className="flex min-h-11 items-center gap-2">{cb(allOn, "Select all shown documents", () => setSel(allOn ? new Set() : new Set(shown.map((d) => d.id))))}<span className="text-muted-foreground">{picked.length ? `${picked.length} selected` : `${shown.length} document${shown.length === 1 ? "" : "s"}`}</span></label>
            {picked.length > 0 && <>
              <label className="sr-only" htmlFor="bulk-folder">Move to collection</label>
              <input id="bulk-folder" list="folders" value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder="Move to collection…" className={field + " !w-48"} />
              <datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist>
              <Button variant="outline" disabled={!bulk.trim()} onClick={() => { picked.forEach((d) => updateDoc(d.id, { folder: bulk.trim() })); logActivity(`moved ${picked.length} document${picked.length === 1 ? "" : "s"} to`, bulk.trim(), "doc"); toast(`Moved to ${bulk.trim()}.`); setBulk(""); }}>Move</Button>
              <Button variant="outline" onClick={() => { const o = new Set(unselected); picked.forEach((d) => o.delete(d.id)); w.selectMany(picked.map((d) => d.id), true); toast("Included in Ask."); }}>Include in Ask</Button>
              <Button variant="outline" onClick={() => { w.selectMany(picked.map((d) => d.id), false); toast("Left out of Ask."); }}>Leave out</Button>
              <Button variant="outline" className="text-danger" onClick={bulkDelete}><NTrash width={16} height={16} />Delete</Button>
            </>}
            <Button variant="ghost" className="ml-auto" onClick={() => { download("docuchat-library.csv", ["name,collection,tags,passages,words,added", ...docs.map((d) => [d.name, d.folder, d.tags.join(" "), counts[d.id] ?? 0, words(d), new Date(d.addedAt).toISOString()].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n"), "text/csv"); logActivity("exported the library to CSV", "Library", "export"); toast("Library CSV downloaded."); }}><NDownload width={16} height={16} />Export CSV</Button>
          </div>
          {shown.length === 0 ? <Empty title="No documents match" body="Try a different search or clear the collection and tag filters." action={<Button variant="outline" onClick={() => { setText(""); setFolder(""); setTag(""); }}>Clear filters</Button>} />
            : (
            <ul aria-label="Loaded documents" className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {shown.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 sm:flex-nowrap">
                  {cb(sel.has(d.id), `Select ${d.name}`, () => flip(d.id))}
                  <div className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-0">
                    <Link href={`/workspace/library/doc/?id=${encodeURIComponent(d.id)}`} className="block min-h-6 font-medium [overflow-wrap:anywhere] hover:underline">{d.name}</Link>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">{d.folder && <Badge>{d.folder}</Badge>}{d.tags.map((t) => <Badge key={t}>#{t}</Badge>)}<span>{counts[d.id] ?? 0} passages · {words(d).toLocaleString()} words · added {ago(d.addedAt)}</span></p>
                  </div>
                  <label className="flex min-h-11 items-center gap-2 text-xs text-muted-foreground">{cb(!unselected.has(d.id), `Search ${d.name} when asking`, () => toggle(d.id))}In Ask</label>
                  <Button variant="ghost" onClick={() => w.setModal({ k: "summary", id: d.id })}>Summary</Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {w.embStatus && docs.length > 0 && <p role="status" className="mt-4 text-xs text-muted-foreground">{w.embStatus}</p>}
    </div>
  );
}
