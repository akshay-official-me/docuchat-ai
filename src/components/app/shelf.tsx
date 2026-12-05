"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Tick } from "@/components/app/scope-bar";
import { Button } from "@/components/kit/ui";
import { answeredRate, shortDoc, since } from "@/lib/analytics";
import { update, useWS } from "@/lib/store";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/cn";

/** The documents beside the reading column: what is on the shelf, and which of them the next question searches. */
export function Shelf() {
  const { docs, counts, unselected, toggle } = useWorkspace();
  const ws = useWS();
  const week = since(ws?.events ?? [], 7);
  return (
    <aside aria-label="Shelf" className="hidden self-start xl:sticky xl:top-20 xl:block print:!hidden">
      <h2 className="kicker pb-2">On the shelf · {docs.length}</h2>
      <ul className="space-y-1">
        {docs.map((d) => (
          <li key={d.id} className={cn("flex gap-3 border-l-4 py-2 pl-2.5", unselected.has(d.id) ? "border-border opacity-80" : "border-primary")}>
            <div className="min-w-0 flex-1">
              <Link href={`/workspace/library/doc/?id=${encodeURIComponent(d.id)}`} className="serif block min-h-6 text-[0.95rem] leading-snug [overflow-wrap:anywhere] hover:underline">{shortDoc(d.name)}</Link>
              <p className="text-xs text-muted-foreground">{d.folder ? `${d.folder} · ` : ""}{counts[d.id] ?? 0} passages</p>
            </div>
            <Tick on={!unselected.has(d.id)} onChange={() => toggle(d.id)} label={`Search in ${shortDoc(d.name)}`} />
          </li>
        ))}
      </ul>
      <Link href="/workspace/library/?add=1" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-primary underline">Add a document</Link>
      {week.length > 0 && <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">{week.length} questions in 7 days, {Math.round(answeredRate(week) * 100)}% answered (includes sample history). <Link href="/workspace/analytics/" className="inline-flex min-h-6 items-center underline">See the gaps</Link></p>}
    </aside>
  );
}

/** Getting started, as a pill that can be put away. */
export function Guide() {
  const ws = useWS();
  const { docs, ai } = useWorkspace();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", off); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (!ws || ws.checklistDismissed) return null;
  const steps = [
    ["Ask your own question", ws.events.some((e) => !e.s), "/workspace/"],
    ["Add your own document", docs.some((d) => d.origin !== "sample"), "/workspace/library/?add=1"],
    ["Invite a teammate", ws.members.length > 5, "/workspace/team/"],
    ["Connect your own model key", ai.mode === "byok" && !!ai.config, "/workspace/settings/#ai"],
  ] as const;
  const done = steps.filter((s) => s[1]).length;
  if (done === steps.length) return null;
  return (
    <div ref={ref} className="relative print:hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 rounded-full border border-foreground/25 bg-card px-4 text-xs font-medium hover:bg-muted">Guide {done}/{steps.length}</button>
      {open && (
        <div role="region" aria-label="Getting started" className="rise absolute right-0 z-30 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-border bg-card p-2 shadow-xl max-sm:fixed max-sm:inset-x-3 max-sm:w-auto">
          <ul>{steps.map(([l, ok, href]) => (
            <li key={l}><Link href={href} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-muted">
              <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border text-[11px]", ok ? "border-accent bg-accent text-background" : "border-foreground/40")}>{ok ? "✓" : ""}</span>
              <span className={ok ? "line-through" : ""}>{l}</span><span className="sr-only">{ok ? "done" : "to do"}</span></Link></li>))}</ul>
          <Button variant="ghost" className="w-full" onClick={() => update((x) => ({ ...x, checklistDismissed: true }))}>Hide guide</Button>
        </div>
      )}
    </div>
  );
}
