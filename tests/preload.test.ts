import { describe, expect, it } from "vitest";
import { buildPreload } from "../src/lib/preload";
import { SAMPLES } from "../src/lib/workspace";
import { checkEvidence } from "../src/lib/evidence";
import type { StoredDoc } from "../src/lib/types";

const docs: StoredDoc[] = SAMPLES.map((s, i) => ({ id: `s${i}`, name: s.name, folder: s.folder, tags: s.tags, pages: [{ text: s.text }], addedAt: i }));

describe("demo preload", () => {
  const turns = buildPreload(docs, 1_000_000_000);
  it("gives cited answers with real passages, and one honest not-found", () => {
    expect(turns.map((t) => t.state)).toEqual(["done", "done", "done", "done"]);
    for (const t of turns.filter((x) => !x.notFound)) { expect(t.a).toMatch(/\[\d\]/); expect(t.sources.length).toBeGreaterThan(0); }
    expect(turns.filter((t) => t.notFound)).toHaveLength(1);
    expect(turns[1].a).toContain("within one hour");
  });
  it("answers hold up against their own evidence check", () => {
    for (const t of turns.filter((x) => !x.notFound)) expect(checkEvidence(t.a, t.sources).some((c) => c.status === "supported")).toBe(true);
  });
});
