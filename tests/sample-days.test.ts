import { describe, expect, it } from "vitest";
import { byDay, weekendsQuiet } from "../src/lib/analytics";
import { seedEvents } from "../src/lib/store";

describe("sample history", () => {
  for (const hour of [0, 5, 12, 23]) {
    it(`keeps weekends quiet for a visitor at ${hour}:30`, () => {
      const now = new Date(2026, 11, 6, hour, 30).getTime(), ev = seedEvents(now);
      expect(ev.every((e) => e.t <= now)).toBe(true);
      const series = byDay(ev, 28, now);
      expect(series.filter((d) => [0, 6].includes(new Date(`${d.day}T12:00:00`).getDay())).every((d) => d.total <= 2)).toBe(true);
      expect(weekendsQuiet(series)).toBe(true);
    });
  }
  it("makes no weekend claim when weekends are as busy", () => {
    expect(weekendsQuiet([{ day: "2026-12-04", label: "", answered: 1, notFound: 0, total: 1 }, { day: "2026-12-05", label: "", answered: 5, notFound: 0, total: 5 }])).toBe(false);
  });
});
