"use client";
import { useMemo, useState } from "react";
import { Badge, Button } from "@/components/kit/ui";
import { cn } from "@/lib/cn";
import { IconCheck, IconClose, IconDoc, IconFolder } from "@/components/kit/icons";
import type { StoredDoc } from "@/lib/types";

type Props = {
  docs: StoredDoc[]; counts: Record<string, number>; unselected: Set<string>;
  onToggle: (id: string) => void; onSelectMany: (ids: string[], on: boolean) => void;
  onUpdate: (id: string, patch: Partial<Pick<StoredDoc, "name" | "folder" | "tags">>) => void;
  onDelete: (id: string) => void; onSummary: (id: string) => void;
  scope: string; onScope: (folder: string) => void;
};

const field = "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm";

export function Library({ docs, counts, unselected, onToggle, onSelectMany, onUpdate, onDelete, onSummary, scope, onScope }: Props) {
  const [text, setText] = useState("");
  const [folder, setFolder] = useState("");
  const [tag, setTag] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const folders = useMemo(() => [...new Set(docs.map((d) => d.folder).filter(Boolean))].sort(), [docs]);
  const tags = useMemo(() => [...new Set(docs.flatMap((d) => d.tags))].sort(), [docs]);
  const shown = docs.filter((d) => (!folder || d.folder === folder) && (!tag || d.tags.includes(tag)) && (!text || (d.name + " " + d.tags.join(" ")).toLowerCase().includes(text.toLowerCase())));
  const selectedCount = docs.filter((d) => !unselected.has(d.id)).length;

  return (
    <div className="space-y-3">
      {docs.length > 1 && (
        <div className="space-y-2">
          <label className="block text-xs font-medium text-muted-foreground" htmlFor="lib-filter">Filter documents</label>
          <input id="lib-filter" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name or tag…" className={field} />
          {(folders.length > 0 || tags.length > 0) && (
            <div className="flex flex-wrap items-end gap-2">
              {folders.length > 0 && (
                <div className="min-w-0 flex-1">
                  <label className="block text-xs font-medium text-muted-foreground" htmlFor="lib-folder">Folder</label>
                  <select id="lib-folder" value={folder} onChange={(e) => setFolder(e.target.value)} className={field}>
                    <option value="">All folders</option>{folders.map((f) => <option key={f}>{f}</option>)}
                  </select>
                </div>
              )}
              {tags.length > 0 && (
                <div className="min-w-0 flex-1">
                  <label className="block text-xs font-medium text-muted-foreground" htmlFor="lib-tag">Tag</label>
                  <select id="lib-tag" value={tag} onChange={(e) => setTag(e.target.value)} className={field}>
                    <option value="">All tags</option>{tags.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {folders.length > 0 && (
        <fieldset className="space-y-1" data-testid="scope">
          <legend className="text-xs font-medium text-muted-foreground">Chat scope: ask about</legend>
          <div className="flex flex-wrap gap-2">
            {["", ...folders].map((f) => (
              <button key={f || "all"} type="button" aria-pressed={scope === f} onClick={() => onScope(f)}
                className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium", scope === f ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted")}>
                {f ? <><IconFolder width={16} height={16} />{f}</> : "All documents"}
              </button>
            ))}
          </div>
          {scope && <p role="status" className="text-xs text-muted-foreground">Questions use only documents in folder “{scope}”.</p>}
        </fieldset>
      )}
      {docs.length > 1 && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span role="status">{selectedCount} of {docs.length} included in questions</span>
          <span className="flex">
            <button type="button" className="min-h-11 rounded px-2 underline" onClick={() => onSelectMany(shown.map((d) => d.id), true)}>All</button>
            <button type="button" className="min-h-11 rounded px-2 underline" onClick={() => onSelectMany(shown.map((d) => d.id), false)}>None</button>
          </span>
        </div>
      )}
      <ul className="space-y-1.5" aria-label="Loaded documents">
        {shown.map((d) => (
          <li key={d.id} className="rounded-lg border border-border bg-muted/60 px-2 py-1.5 text-sm">
            <div className="flex items-center gap-1">
              <label className="relative -my-1 flex size-11 shrink-0 cursor-pointer items-center justify-center" title="Include in questions">
                <input type="checkbox" checked={!unselected.has(d.id)} onChange={() => onToggle(d.id)} aria-label={`Include ${d.name} in questions`} className="peer absolute inset-0 m-0 size-11 cursor-pointer opacity-0" />
                <span aria-hidden className="flex size-6 items-center justify-center rounded-md border-2 border-foreground/50 bg-card text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"><IconCheck width={16} height={16} strokeWidth={2.4} /></span>
              </label>
              <span className="flex min-w-0 flex-1 items-center gap-1.5" title={d.name}><IconDoc width={16} height={16} className="shrink-0 text-primary" /><span className="truncate font-medium">{d.name}</span></span>
              <Badge className="shrink-0 bg-background">{counts[d.id] ?? 0} {counts[d.id] === 1 ? "passage" : "passages"}</Badge>
              <button aria-label={`Remove ${d.name}`} onClick={() => onDelete(d.id)} className="inline-flex size-11 shrink-0 items-center justify-center rounded text-muted-foreground hover:text-foreground"><IconClose width={16} height={16} /></button>
            </div>
            {(d.folder || d.tags.length > 0) && (
              <p className="flex flex-wrap gap-1 pb-1 pl-11 text-xs text-muted-foreground">
                {d.folder && <span className="inline-flex items-center gap-1"><IconFolder width={14} height={14} />{d.folder}</span>}
                {d.tags.map((t) => <span key={t} className="rounded bg-background px-1.5">#{t}</span>)}
              </p>
            )}
            <div className="flex gap-1 pl-10">
              <button type="button" onClick={() => onSummary(d.id)} className="min-h-11 rounded px-2 text-xs font-medium text-primary hover:underline" aria-label={`Summary and FAQ for ${d.name}`}>Summary &amp; FAQ</button>
              <button type="button" aria-expanded={editing === d.id} onClick={() => setEditing(editing === d.id ? null : d.id)} className="min-h-11 rounded px-2 text-xs font-medium text-primary hover:underline" aria-label={`Rename or organise ${d.name}`}>Organise</button>
            </div>
            {editing === d.id && <EditForm doc={d} folders={folders} onDone={() => setEditing(null)} onSave={(p) => { onUpdate(d.id, p); setEditing(null); }} />}
          </li>
        ))}
      </ul>
      {docs.length > 0 && shown.length === 0 && <p className="text-xs text-muted-foreground">No documents match this filter.</p>}
    </div>
  );
}

function EditForm({ doc, folders, onSave, onDone }: { doc: StoredDoc; folders: string[]; onSave: (p: { name: string; folder: string; tags: string[] }) => void; onDone: () => void }) {
  const [name, setName] = useState(doc.name);
  const [folder, setFolder] = useState(doc.folder);
  const [tags, setTags] = useState(doc.tags.join(", "));
  const id = `ed-${doc.id}`;
  return (
    <form className="mt-1 space-y-2 border-t border-border/60 p-2" onSubmit={(e) => { e.preventDefault(); onSave({ name: name.trim() || doc.name, folder: folder.trim().slice(0, 40), tags: [...new Set(tags.split(",").map((t) => t.trim().replace(/^#/, "").slice(0, 24)).filter(Boolean))].slice(0, 8) }); }}>
      <div><label htmlFor={`${id}-n`} className="block text-xs font-medium text-muted-foreground">Name</label><input id={`${id}-n`} value={name} onChange={(e) => setName(e.target.value)} className={field} /></div>
      <div><label htmlFor={`${id}-f`} className="block text-xs font-medium text-muted-foreground">Folder</label><input id={`${id}-f`} list={`${id}-fl`} value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="e.g. HR" className={field} /><datalist id={`${id}-fl`}>{folders.map((f) => <option key={f} value={f} />)}</datalist></div>
      <div><label htmlFor={`${id}-t`} className="block text-xs font-medium text-muted-foreground">Tags (comma separated)</label><input id={`${id}-t`} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="policy, 2026" className={field} /></div>
      <div className={cn("flex gap-2")}><Button type="submit">Save</Button><Button type="button" variant="outline" onClick={onDone}>Cancel</Button></div>
    </form>
  );
}
