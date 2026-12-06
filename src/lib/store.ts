// Workspace metadata (settings, team, activity log, notifications, usage events) lives in this browser's localStorage.
// Documents and chats live in IndexedDB (db.ts). Nothing here is sent to a server; the team and keys are a mock.
import { useSyncExternalStore } from "react";

export type Role = "Owner" | "Admin" | "Editor" | "Viewer";
export const ROLES: Role[] = ["Owner", "Admin", "Editor", "Viewer"];
export type Member = { id: string; name: string; email: string; role: Role; status: "active" | "invited"; lastActive: number | null };
export type Activity = { id: string; t: number; actor: string; verb: string; target: string; kind: "doc" | "chat" | "team" | "settings" | "export" | "key" };
export type Notice = { id: string; t: number; title: string; body: string; read: boolean; href?: string };
export type Level = "high" | "medium" | "low" | "none";
/** One answered (or declined) question. `s` marks seeded sample history. */
export type Ev = { t: number; level: Level; mode: "demo" | "byok"; doc: string; user: string; q?: string; s?: 1 };
export type ApiKey = { id: string; name: string; prefix: string; created: number; lastUsed: number | null; scope: "read" | "read-write" };
export type Settings = { workspace: string; answerStyle: "concise" | "detailed"; showEvidence: boolean; retentionDays: number; digest: boolean; alertNotFound: boolean; semantic: boolean };
export type WS = {
  v: 1; session: { name: string; email: string; role: Role } | null; onboarded: boolean; checklistDismissed: boolean; preloaded?: boolean;
  settings: Settings; members: Member[]; activity: Activity[]; notices: Notice[]; events: Ev[]; keys: ApiKey[]; roadmap: string[];
};

export { PLANS } from "./plans";

const KEY = "dc:ws";
const DAY = 86_400_000;
const empty = (): WS => ({
  v: 1, session: null, onboarded: false, checklistDismissed: false,
  settings: { workspace: "Halden & Brook", answerStyle: "concise", showEvidence: true, retentionDays: 90, digest: true, alertNotFound: true, semantic: false },
  members: [], activity: [], notices: [], events: [], keys: [], roadmap: [],
});

let state: WS | null = null;
const listeners = new Set<() => void>();
function load(): WS | null {
  if (state) return state;
  if (typeof localStorage === "undefined") return null;
  try { const raw = localStorage.getItem(KEY); if (raw) { const j = JSON.parse(raw) as WS; if (j.v === 1) return (state = j); } } catch { /* corrupt: start clean */ }
  return (state = empty());
}
function commit(next: WS) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode or quota: keep in memory */ }
  listeners.forEach((l) => l());
}
export const getWS = (): WS => load() ?? empty();
export const update = (fn: (w: WS) => WS) => commit(fn(getWS()));
/** Test helper. */
export function resetStore() { state = null; try { localStorage.removeItem(KEY); } catch { /* ignore */ } listeners.forEach((l) => l()); }

/** Subscribe to the store. Server render and first client render both see `null`, so there is no hydration mismatch. */
export function useWS(): WS | null {
  return useSyncExternalStore((cb) => { listeners.add(cb); const on = (e: StorageEvent) => { if (e.key === KEY) { state = null; cb(); } }; window.addEventListener("storage", on); return () => { listeners.delete(cb); window.removeEventListener("storage", on); }; }, () => load(), () => null);
}

const uid = () => Math.random().toString(36).slice(2, 9);
export function logActivity(verb: string, target: string, kind: Activity["kind"], actor?: string) {
  update((w) => ({ ...w, activity: [{ id: uid(), t: Date.now(), actor: actor ?? w.session?.name ?? "You", verb, target, kind }, ...w.activity].slice(0, 400) }));
}
export function notify(title: string, body: string, href?: string) {
  update((w) => ({ ...w, notices: [{ id: uid(), t: Date.now(), title, body, read: false, href }, ...w.notices].slice(0, 100) }));
}
export function recordEvent(level: Level, mode: "demo" | "byok", doc: string, q?: string) {
  update((w) => ({ ...w, events: [...w.events, { t: Date.now(), level, mode, doc, user: w.session?.name ?? "You", q }].slice(-3000) }));
  if (level === "none" && getWS().settings.alertNotFound) notify("A question had no answer in your documents", "Consider adding the missing document to the library.", "/workspace/history/");
}

// Deterministic generator so the sample history is the same on every first run.
function lcg(seed: number) { let s = seed; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }

const GAPS = ["Do we have a policy on cryptocurrency expenses?", "What is the notice period for the Brightline contract?", "Can contractors use personal laptops?", "What is the parental leave policy in Germany?", "Who approves travel above $2,000?", "Is there a dress code for client visits?"];
const NAMES = ["Maya Okafor", "Daniel Reyes", "Priya Natarajan", "Tomasz Wieczorek"];
const DOCS = ["Halden-Brook-Remote-Work-Handbook.md", "Halden-Brook-Information-Security-Policy.md", "Northwind-Freight-Master-Services-Agreement.md"];

export function seedEvents(now: number, days = 28): Ev[] {
  const r = lcg(2026), out: Ev[] = [];
  for (let d = days - 1; d >= 0; d--) {
    const day = new Date(now - d * DAY), wk = day.getDay();
    const n = wk === 0 || wk === 6 ? Math.floor(r() * 3) : 5 + Math.floor(r() * 12) + Math.floor((days - d) / 6);
    // Keep each sample day on its own calendar day: around local midday, and never in the future.
    const midnight = new Date(now - d * DAY).setHours(0, 0, 0, 0), to = Math.min(midnight + 16 * 3600_000, now), from = Math.min(midnight + 8 * 3600_000, midnight + (to - midnight) / 2);
    for (let i = 0; i < n; i++) {
      const p = r();
      out.push({ t: Math.floor(from + r() * (to - from)), level: p < 0.6 ? "high" : p < 0.86 ? "medium" : p < 0.95 ? "low" : "none", mode: r() < 0.8 ? "demo" : "byok", doc: DOCS[Math.floor(r() * r() * 3)], user: NAMES[Math.floor(r() * 4)], q: p >= 0.95 ? GAPS[Math.floor(r() * GAPS.length)] : undefined, s: 1 });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

export function seed(session: NonNullable<WS["session"]>): WS {
  const now = Date.now(), w = empty();
  const m = (name: string, email: string, role: Role, status: Member["status"], ago: number | null): Member => ({ id: uid(), name, email, role, status, lastActive: ago === null ? null : now - ago });
  w.session = session;
  w.members = [
    m("Maya Okafor", "maya@haldenbrook.example", "Owner", "active", 5 * 60_000),
    m("Daniel Reyes", "daniel@haldenbrook.example", "Admin", "active", 2 * 3600_000),
    m("Priya Natarajan", "priya@haldenbrook.example", "Editor", "active", DAY),
    m("Tomasz Wieczorek", "tomasz@haldenbrook.example", "Viewer", "active", 3 * DAY),
    m("Ines Duarte", "ines@haldenbrook.example", "Viewer", "invited", null),
  ];
  w.events = seedEvents(now);
  const a = (ago: number, actor: string, verb: string, target: string, kind: Activity["kind"]): Activity => ({ id: uid(), t: now - ago, actor, verb, target, kind });
  w.activity = [
    a(12 * 60_000, "Priya Natarajan", "asked a question in", "Information Security Policy", "chat"),
    a(95 * 60_000, "Daniel Reyes", "exported the chat to CSV", "History", "export"),
    a(5 * 3600_000, "Maya Okafor", "uploaded", "Northwind Freight MSA", "doc"),
    a(DAY, "Maya Okafor", "invited", "ines@haldenbrook.example as Viewer", "team"),
    a(DAY + 3600_000, "Daniel Reyes", "created API key", "ci-docs-sync", "key"),
    a(2 * DAY, "Priya Natarajan", "tagged a document", "Remote Work Handbook (policy)", "doc"),
    a(3 * DAY, "Maya Okafor", "changed retention to", "90 days", "settings"),
    a(5 * DAY, "Tomasz Wieczorek", "opened a share link to", "Parental leave Q&A", "chat"),
  ];
  w.notices = [
    { id: uid(), t: now - 40 * 60_000, title: "Priya asked 3 questions in Security Policy", body: "2 were answered with high confidence, 1 had no answer. Review it in History.", read: false, href: "/workspace/history/" },
    { id: uid(), t: now - 6 * 3600_000, title: "Ines Duarte has not accepted the invite", body: "The invitation to join as Viewer is still pending.", read: false, href: "/workspace/team/" },
    { id: uid(), t: now - 2 * DAY, title: "Usage is at 36% of the Team plan", body: "Questions used this month are well under the monthly limit.", read: true, href: "/workspace/billing/" },
  ];
  w.keys = [{ id: uid(), name: "ci-docs-sync", prefix: "dc_demo_8f3a", created: now - DAY, lastUsed: now - 3 * 3600_000, scope: "read-write" }];
  return w;
}

/** Sign in as the demo user: seeds the workspace on the first visit and keeps it afterwards. */
export function signIn(name = "Maya Okafor", email = "maya@haldenbrook.example") {
  const cur = getWS();
  if (cur.members.length) commit({ ...cur, session: { name, email, role: "Owner" } });
  else commit(seed({ name, email, role: "Owner" }));
}
export function signOut() { update((w) => ({ ...w, session: null })); }
export function wipeWorkspace() { commit(empty()); }
