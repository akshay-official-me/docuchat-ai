import type { Ev, Level } from "./store";

export type DayPoint = { day: string; label: string; answered: number; notFound: number; total: number };
const DAY = 86_400_000;
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Questions per calendar day for the last `days` days (zero-filled). `none` = declined / not found. */
export function byDay(events: Ev[], days: number, now = Date.now()): DayPoint[] {
  const m = new Map<string, DayPoint>();
  for (let i = days - 1; i >= 0; i--) {
    const t = now - i * DAY, k = dayKey(t);
    m.set(k, { day: k, label: new Date(t).toLocaleDateString("en", { month: "short", day: "numeric" }), answered: 0, notFound: 0, total: 0 });
  }
  for (const e of events) { const p = m.get(dayKey(e.t)); if (!p) continue; p.total++; if (e.level === "none") p.notFound++; else p.answered++; }
  return [...m.values()];
}
/** True only when the range has both kinds of day and a weekend day averages under half a weekday. */
export function weekendsQuiet(series: DayPoint[]): boolean {
  const avg = (end: boolean) => { const v = series.filter((d) => [0, 6].includes(new Date(`${d.day}T12:00:00`).getDay()) === end); return v.length ? v.reduce((s, d) => s + d.total, 0) / v.length : null; };
  const we = avg(true), wd = avg(false);
  return we !== null && wd !== null && we < wd / 2;
}
export function levelMix(events: Ev[]): Record<Level, number> {
  const o: Record<Level, number> = { high: 0, medium: 0, low: 0, none: 0 };
  for (const e of events) o[e.level]++;
  return o;
}
export function topDocs(events: Ev[], n = 5): { doc: string; count: number }[] {
  const m = new Map<string, number>();
  for (const e of events) m.set(e.doc, (m.get(e.doc) ?? 0) + 1);
  return [...m].map(([doc, count]) => ({ doc, count })).sort((a, b) => b.count - a.count).slice(0, n);
}
export function byUser(events: Ev[]): { user: string; count: number }[] {
  const m = new Map<string, number>();
  for (const e of events) m.set(e.user, (m.get(e.user) ?? 0) + 1);
  return [...m].map(([user, count]) => ({ user, count })).sort((a, b) => b.count - a.count);
}
/** Share of questions answered with at least medium confidence. */
export const answeredRate = (events: Ev[]) => (events.length ? events.filter((e) => e.level === "high" || e.level === "medium").length / events.length : 0);
export const since = (events: Ev[], days: number, now = Date.now()) => events.filter((e) => e.t >= now - days * DAY);
export const monthStart = (now = Date.now()) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
/** Human title for a file name: wraps cleanly instead of being cut off. */
export const shortDoc = (n: string) => n.replace(/\.[a-z]+$/i, "").replace(/^Halden-Brook-/, "").replace(/-/g, " ");

/** Repeated questions become one row with a count: most asked first, then most recent. Events arrive oldest first. */
export function groupQuestions(qs: (string | undefined)[]): { q: string; n: number }[] {
  const seen = new Map<string, { q: string; n: number }>();
  for (const q of [...qs].reverse()) {
    if (!q) continue;
    const k = q.trim().toLowerCase(), row = seen.get(k);
    if (row) row.n++; else seen.set(k, { q, n: 1 });
  }
  return [...seen.values()].sort((a, b) => b.n - a.n);
}
