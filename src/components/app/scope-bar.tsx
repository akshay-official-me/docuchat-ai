"use client";
import { useMemo } from "react";
import { Button } from "@/components/kit/ui";
import { useWorkspace } from "@/lib/workspace";
import { shortDoc } from "@/lib/analytics";
import { IconCheck } from "@/components/kit/icons";
import { field } from "@/components/kit/ui2";

/** Which documents the next question searches: a collection (folder) plus per-document ticks, and the two-document compare mode. */
export function ScopeBar() {
  const { docs, unselected, toggle, selectMany, scope, setScope, cmp, setCmp } = useWorkspace();
  const folders = useMemo(() => [...new Set(docs.map((d) => d.folder).filter(Boolean))].sort(), [docs]);
  const inScope = docs.filter((d) => !scope || d.folder === scope);
  const on = inScope.filter((d) => !unselected.has(d.id)).length;
  return (
    <div className="mb-4 space-y-2 print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="scope-folder" className="sr-only">Collection</label>
        <select id="scope-folder" value={scope} onChange={(e) => setScope(e.target.value)} className={field + " !w-auto min-w-40"}>
          <option value="">All collections</option>{folders.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <details className="relative">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-lg border border-border bg-card px-3 text-sm hover:bg-muted">Searching {on} of {inScope.length} document{inScope.length === 1 ? "" : "s"}</summary>
          <div className="absolute left-0 z-20 mt-1 w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-border bg-card p-2 shadow-xl">
            <div className="flex gap-2 pb-1"><Button variant="ghost" className="min-h-11" onClick={() => selectMany(inScope.map((d) => d.id), true)}>All</Button><Button variant="ghost" className="min-h-11" onClick={() => selectMany(inScope.map((d) => d.id), false)}>None</Button></div>
            <ul className="max-h-60 overflow-y-auto">{inScope.map((d) => (
              <li key={d.id}><label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-muted">
                <span className="relative flex size-6 shrink-0 items-center justify-center"><input type="checkbox" checked={!unselected.has(d.id)} onChange={() => toggle(d.id)} className="peer absolute -inset-2.5 m-0 size-11 cursor-pointer opacity-0" /><span aria-hidden className="flex size-6 items-center justify-center rounded-md border-2 border-foreground/50 bg-card text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"><IconCheck width={16} height={16} strokeWidth={2.4} /></span></span>
                <span className="min-w-0 truncate">{shortDoc(d.name)}</span></label></li>
            ))}</ul>
          </div>
        </details>
        {docs.length > 1 && <Button variant={cmp.on ? "primary" : "outline"} aria-pressed={cmp.on} onClick={() => setCmp((c) => ({ on: !c.on, a: c.a || docs[0].id, b: c.b || docs[1].id }))}>Compare two documents</Button>}
      </div>
      {cmp.on && docs.length > 1 && (
        <div className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-2">
          {(["a", "b"] as const).map((k) => (
            <div key={k}><label htmlFor={`cmp-${k}`} className="block text-xs font-medium text-muted-foreground">Document {k.toUpperCase()}</label>
              <select id={`cmp-${k}`} value={cmp[k]} onChange={(e) => setCmp({ ...cmp, [k]: e.target.value })} className={field}>{docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
          ))}
          <p className="text-xs text-muted-foreground sm:col-span-2">Questions retrieve passages from each document separately and compare them. Pick two different documents.</p>
        </div>
      )}
    </div>
  );
}
