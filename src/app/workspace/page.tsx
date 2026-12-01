"use client";
import Link from "next/link";
import { IconCheck } from "@/components/kit/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card } from "@/components/kit/ui";
import { Empty, PageHeader, Skeleton, Stat, ago, field } from "@/components/kit/ui2";
import { SUGGESTED } from "@/lib/demo";
import { answeredRate, since } from "@/lib/analytics";
import { logActivity, update, useWS } from "@/lib/store";
import { SAMPLES, useWorkspace } from "@/lib/workspace";
import { useToast } from "@/components/app/toast";
import { cn } from "@/lib/cn";

function Wizard() {
  const ws = useWS()!;
  const w = useWorkspace();
  const { toast } = useToast();
  const [name, setName] = useState(ws.settings.workspace);
  const [pick, setPick] = useState<string[]>(SAMPLES.map((s) => s.name));
  const [seedQ, setSeedQ] = useState(true);
  const [busy, setBusy] = useState(false);
  const finish = async () => {
    setBusy(true);
    update((x) => ({ ...x, settings: { ...x.settings, workspace: name.trim() || x.settings.workspace } }));
    if (pick.length) await w.loadSamples(pick);
    update((x) => ({ ...x, onboarded: true }));
    logActivity("finished setup of", name, "settings");
    toast("Workspace ready.");
    if (seedQ && pick.includes(SAMPLES[0].name)) { await new Promise((r) => setTimeout(r, 200)); for (const q of SUGGESTED.slice(0, 2)) await w.askLatest(q); }
    setBusy(false);
  };
  return (
    <Card className="mx-auto max-w-2xl space-y-5" role="region" aria-label="Set up your workspace">
      <div><p className="kicker">Step 1 of 1 · about a minute</p><h1 className="serif text-2xl font-semibold">Set up your reading room</h1><p className="text-sm text-muted-foreground">Welcome, {ws.session?.name.split(" ")[0]}. Pick a name and some sample documents to ask about. Everything stays in this browser.</p></div>
      <div><label htmlFor="wn" className="block text-xs font-medium text-muted-foreground">Workspace name</label><input id="wn" className={field} value={name} onChange={(e) => setName(e.target.value)} /></div>
      <fieldset><legend className="text-xs font-medium text-muted-foreground">Sample documents (fictional)</legend>
        <ul className="mt-1 space-y-1">{SAMPLES.map((s) => (
          <li key={s.name}><label className="flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 text-sm"><span className="relative flex size-6 shrink-0 items-center justify-center"><input type="checkbox" checked={pick.includes(s.name)} onChange={(e) => setPick((p) => (e.target.checked ? [...p, s.name] : p.filter((n) => n !== s.name)))} className="peer absolute -inset-2.5 m-0 size-11 cursor-pointer opacity-0" /><span aria-hidden className="flex size-6 items-center justify-center rounded-md border-2 border-foreground/50 bg-card text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"><IconCheck width={16} height={16} strokeWidth={2.4} /></span></span><span className="flex-1">{s.name}</span><Badge>{s.folder}</Badge></label></li>))}</ul></fieldset>
      <label className="flex min-h-11 items-center gap-3 text-sm"><span className="relative flex size-6 shrink-0 items-center justify-center"><input type="checkbox" checked={seedQ} onChange={(e) => setSeedQ(e.target.checked)} className="peer absolute -inset-2.5 m-0 size-11 cursor-pointer opacity-0" /><span aria-hidden className="flex size-6 items-center justify-center rounded-md border-2 border-foreground/50 bg-card text-transparent peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"><IconCheck width={16} height={16} strokeWidth={2.4} /></span></span>Ask two example questions so History is not empty</label>
      <p className="text-xs text-muted-foreground">AI mode starts in <strong>demo</strong>: answers are recorded for the handbook and no text is generated. Add your own model key later in Settings.</p>
      <div className="flex gap-2"><Button disabled={busy} onClick={finish}>{busy ? "Setting up…" : "Create workspace"}</Button><Button variant="ghost" disabled={busy} onClick={() => update((x) => ({ ...x, onboarded: true }))}>Skip</Button></div>
    </Card>
  );
}

export default function Overview() {
  const router = useRouter();
  const ws = useWS();
  const w = useWorkspace();
  const [q, setQ] = useState("");
  if (!ws || !w.ready) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-32" /></div>;
  if (!ws.onboarded) return <Wizard />;
  const week = since(ws.events, 7);
  const rate = answeredRate(week);
  const steps = [
    ["Add a document", w.docs.length > 0, "/workspace/library/"],
    ["Ask a question", w.turns.length > 0, "/workspace/ask/"],
    ["Invite a teammate", ws.members.some((m) => m.status === "invited"), "/workspace/team/"],
    ["Create an API key", ws.keys.length > 0, "/workspace/integrations/"],
  ] as const;
  const done = steps.filter((s) => s[1]).length;
  const hr = new Date().getHours();
  const greet = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  return (
    <div>
      <PageHeader title={`${greet}, ${ws.session?.name.split(" ")[0]}`} sub={`${ws.settings.workspace} · overview of the last 7 days`} />
      <form className="mb-6 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!q.trim()) return; const t = q.trim(); router.push(`/workspace/ask/?q=${encodeURIComponent(t)}`); }}>
        <label htmlFor="qa" className="sr-only">Ask your documents</label>
        <input id="qa" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask your documents anything…" className={field} />
        <Button type="submit" className="shrink-0 whitespace-nowrap">Ask</Button></form>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Questions" value={String(week.length)} hint="last 7 days, includes sample history" />
        <Stat label="Answered" value={week.length ? `${Math.round(rate * 100)}%` : "–"} hint="found in documents" tone={rate > 0.8 ? "ok" : "warn"} />
        <Stat label="Documents" value={String(w.docs.length)} hint={`${w.chunks.length} passages`} />
        <Stat label="Unread alerts" value={String(ws.notices.filter((n) => !n.read).length)} hint="notifications" />
      </div>
      {!ws.checklistDismissed && done < steps.length && (
        <Card className="mt-6"><div className="mb-2 flex items-center justify-between"><h2 className="serif text-lg font-semibold">Getting started · {done}/{steps.length}</h2>
          <Button variant="ghost" onClick={() => update((x) => ({ ...x, checklistDismissed: true }))}>Dismiss</Button></div>
          <ul className="grid gap-2 sm:grid-cols-2">{steps.map(([l, ok, href]) => (
            <li key={l}><Link href={href} className={cn("flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 text-sm hover:bg-muted", ok && "text-muted-foreground")}>
              <span aria-hidden className={cn("grid size-5 place-items-center rounded-full border text-[11px]", ok ? "border-accent bg-accent text-background" : "border-foreground/40")}>{ok ? "✓" : ""}</span>
              <span className={ok ? "line-through" : ""}>{l}</span><span className="sr-only">{ok ? "done" : "to do"}</span></Link></li>))}</ul></Card>)}
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card><div className="mb-2 flex items-center justify-between"><h2 className="serif text-lg font-semibold">Recent questions</h2><Link href="/workspace/history/" className="text-sm text-primary underline">All</Link></div>
          {w.turns.length === 0 ? <Empty title="No questions yet" body="Ask something above to see it here." /> : (
            <ul className="divide-y divide-border">{w.turns.slice(-5).reverse().map((t) => <li key={t.id} className="py-2 text-sm"><Link className="font-medium hover:underline" href="/workspace/history/">{t.q}</Link><p className="text-xs text-muted-foreground">{t.at ? ago(t.at) : ""} {t.confidence ? `· ${t.confidence}` : ""}</p></li>)}</ul>)}</Card>
        <Card><div className="mb-2 flex items-center justify-between"><h2 className="serif text-lg font-semibold">Recent activity</h2><Link href="/workspace/activity/" className="text-sm text-primary underline">All</Link></div>
          <ul className="divide-y divide-border">{ws.activity.slice(0, 5).map((a) => <li key={a.id} className="py-2 text-sm"><strong>{a.actor}</strong> {a.verb} <span className="text-muted-foreground">{a.target}</span><p className="text-xs text-muted-foreground">{ago(a.t)}</p></li>)}</ul></Card>
      </div>
    </div>
  );
}
