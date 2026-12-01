import { describe, expect, it } from "vitest";
import { answeredRate, byDay, levelMix, monthStart, since, topDocs } from "../src/lib/analytics";
import { seedEvents } from "../src/lib/store";

const NOW = Date.UTC(2026, 11, 1, 12);
describe("seeded usage events", () => {
  const ev = seedEvents(NOW, 28);
  it("is deterministic", () => expect(seedEvents(NOW, 28)).toEqual(ev));
  it("stays inside the window and is flagged as sample data", () => {
    expect(ev.length).toBeGreaterThan(50);
    expect(ev.every((e) => e.t <= NOW && e.t >= NOW - 28 * 86_400_000 && e.s === 1)).toBe(true);
  });
  it("has not-found questions with text for the gaps view", () => expect(ev.some((e) => e.level === "none" && e.q)).toBe(true));
});
describe("analytics", () => {
  const ev = seedEvents(NOW, 28);
  it("byDay yields one point per day and totals match", () => {
    const d = byDay(ev, 28, NOW);
    expect(d).toHaveLength(28);
    expect(d.reduce((a, p) => a + p.total, 0)).toBe(ev.length);
    expect(d.every((p) => p.answered + p.notFound === p.total)).toBe(true);
  });
  it("levelMix sums to the event count", () => expect(Object.values(levelMix(ev)).reduce((a, b) => a + b, 0)).toBe(ev.length));
  it("answeredRate is 0 for no events and within 0..1", () => { expect(answeredRate([])).toBe(0); const r = answeredRate(ev); expect(r).toBeGreaterThan(0); expect(r).toBeLessThanOrEqual(1); });
  it("since filters by age", () => expect(since(ev, 7, NOW).every((e) => e.t >= NOW - 7 * 86_400_000)).toBe(true));
  it("topDocs is sorted descending", () => { const t = topDocs(ev, 5); expect(t.map((x) => x.count)).toEqual([...t.map((x) => x.count)].sort((a, b) => b - a)); });
  it("monthStart is the first of the month", () => expect(new Date(monthStart(NOW)).getDate()).toBe(1));
});
