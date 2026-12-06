"use client";
import { useMemo, useState } from "react";
import { Button, Card } from "@/components/kit/ui";
import { Empty, PageHeader, Skeleton, Stat, field } from "@/components/kit/ui2";
import { DailyBars, HBars, MixBar } from "@/components/app/charts";
import { download } from "@/components/dialogs";
import { NDownload } from "@/components/kit/nav-icons";
import { useToast } from "@/components/app/toast";
import { answeredRate, byDay, byUser, groupQuestions, levelMix, shortDoc, since, topDocs, weekendsQuiet } from "@/lib/analytics";
import { logActivity, useWS } from "@/lib/store";

export default function AnalyticsPage() {
  const ws = useWS();
  const { toast } = useToast();
  const [days, setDays] = useState(28);
  const ev = useMemo(() => since(ws?.events ?? [], days), [ws?.events, days]);
  if (!ws) return <div className="space-y-3"><Skeleton className="h-9 w-1/3" /><Skeleton className="h-64" /></div>;
  if (!ws.events.length) return <><PageHeader title="Analytics" /><Empty title="No usage yet" body="Ask a few questions and this page fills with real charts from your own usage." /></>;
  const answered = ev.filter((e) => e.level !== "none");
  const series = byDay(ev, days), mix = levelMix(ev), docs = topDocs(answered), users = byUser(ev), rate = answeredRate(ev);
  const gaps = groupQuestions(ev.filter((e) => e.level === "none").map((e) => e.q)).slice(0, 6);
  const active = series.filter((d) => d.total > 0).length;
  const peak = series.reduce((m, d) => (d.total > m.total ? d : m), series[0]);
  const csv = () => {
    download("docuchat-usage.csv", ["time,user,document,confidence,mode,question", ...ev.map((e) => [new Date(e.t).toISOString(), e.user, e.doc, e.level, e.mode, e.q ?? ""].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n"), "text/csv");
    logActivity("exported usage analytics", `${ev.length} events`, "export"); toast("Usage CSV downloaded.");
  };
  return (
    <div>
      <PageHeader title="Analytics" sub="Computed from this workspace's own question log. Includes sample history from the demo company so the charts are not empty."
        actions={<><div><label htmlFor="range" className="sr-only">Time range</label><select id="range" value={days} onChange={(e) => setDays(Number(e.target.value))} className={field + " !w-auto"}><option value={7}>Last 7 days</option><option value={14}>Last 14 days</option><option value={28}>Last 28 days</option></select></div><Button variant="outline" onClick={csv}><NDownload width={16} height={16} />Export CSV</Button></>} />
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <Stat label="Questions" value={ev.length.toLocaleString()} hint={`${active} active day${active === 1 ? "" : "s"}`} />
        <Stat label="Answered with confidence" value={`${Math.round(rate * 100)}%`} hint="High or medium retrieval confidence" tone={rate > 0.75 ? "ok" : "warn"} />
        <Stat label="No answer found" value={String(mix.none)} hint="Declined instead of guessing" />
        <Stat label="Busiest day" value={peak.total ? String(peak.total) : "0"} hint={peak.total ? peak.label : "No questions in range"} />
      </div>
      <Card className="mt-4 space-y-2"><h2 className="serif text-lg font-semibold">Which days are busiest?</h2>
        <p className="text-sm text-muted-foreground">{peak.total ? `Peak: ${peak.total} questions on ${peak.label}.${weekendsQuiet(series) ? " Weekends are quiet." : ""}` : "No questions in this range."}</p>
        <DailyBars data={series} label={`Questions per day over the last ${days} days. Peak ${peak.total} on ${peak.label}.`} /></Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3"><h2 className="serif text-lg font-semibold">How confident are the answers?</h2>
          <MixBar label={`Confidence mix: ${mix.high} high, ${mix.medium} medium, ${mix.low} low, ${mix.none} not found`} parts={[{ name: "High", value: mix.high, fill: "var(--accent)" }, { name: "Medium", value: mix.medium, fill: "var(--warn)" }, { name: "Low", value: mix.low, fill: "var(--danger)" }, { name: "Not found", value: mix.none, fill: "var(--hl)" }]} /></Card>
        <Card className="space-y-3"><h2 className="serif text-lg font-semibold">Which documents get used?</h2>
          <HBars label={`Most used: ${docs[0] ? shortDoc(docs[0].doc) : "none"}`} total={answered.length} rows={docs.map((d) => ({ name: shortDoc(d.doc), value: d.count }))} /></Card>
        <Card className="space-y-3"><h2 className="serif text-lg font-semibold">Who asks the most?</h2>
          <HBars label="Questions by person" rows={users.map((u) => ({ name: u.user, value: u.count }))} /></Card>
        <Card className="space-y-3"><h2 className="serif text-lg font-semibold">Content gaps: what no document answered</h2>
          {gaps.length ? <ul className="space-y-2 text-sm">{gaps.map((g) => <li key={g.q} className="flex gap-2 border-t border-border pt-2 first:border-0 first:pt-0"><span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-hl ring-1 ring-foreground/40" /><span className="min-w-0 flex-1">{g.q}</span>{g.n > 1 && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">asked {g.n} times</span>}</li>)}</ul> : <p className="text-sm text-muted-foreground">Every question in this range found an answer.</p>}
          <p className="text-xs text-muted-foreground">Add the missing document to the library to close a gap.</p></Card>
      </div>
    </div>
  );
}
