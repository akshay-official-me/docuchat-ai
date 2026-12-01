// @vitest-environment node
import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { claimsOf, checkEvidence, summarize } from "../src/lib/evidence";
import { putVecs, getVecs, textHash, deleteDoc, putDoc, listDocs, clearAll, resetDb } from "../src/lib/db";
import { makeChunks } from "../src/lib/chunk";
import type { Scored } from "../src/lib/retrieve";

const TEXT = "Employees receive 25 vacation days every year. Unused vacation days can be carried over up to five days.";
const src = (t: string): Scored[] => makeChunks("d", "hr.txt", t).map((chunk) => ({ chunk, score: 1 }));

describe("answer evidence (heuristic overlap)", () => {
  it("marks a sentence quoted from the passage as supported, with the matching snippet and source number", () => {
    const [it] = checkEvidence("Employees receive 25 vacation days every year. [1]", src(TEXT));
    expect(it.status).toBe("supported");
    expect(it.source).toBe(1);
    expect(it.snippet).toContain("25 vacation days");
    expect(it.citedMismatch).toBeUndefined();
  });
  it("flags an invented sentence as unsupported with no source", () => {
    const items = checkEvidence("Employees receive 25 vacation days every year. The company also pays for a yearly helicopter holiday abroad.", src(TEXT));
    expect(items.map((i) => i.status)).toEqual(["supported", "unsupported"]);
    expect(items[1].source).toBeUndefined();
    expect(summarize(items)).toEqual({ total: 2, supported: 1, weak: 0, unsupported: 1 });
  });
  it("a changed number lowers overlap below the supported line", () => {
    const [it] = checkEvidence("Employees receive 40 vacation days every year.", src(TEXT));
    expect(it.status).toBe("weak");
    expect(it.missingNumbers).toEqual(["40"]);
  });
  it("flags a citation that points at a passage that does not match", () => {
    const two = [...src("Parking is free for employees on Fridays only."), ...src(TEXT)];
    const [it] = checkEvidence("Employees receive 25 vacation days every year. [1]", two);
    expect(it.citedMismatch).toBe(true);
    expect(it.source).toBe(2);
  });
  it("ignores fragments, strips bold and citation markers, and returns nothing for empty input", () => {
    expect(claimsOf("Yes. **Doc**: ok [1]")).toEqual([]);
    expect(claimsOf("**Vacation** days are 25 per year [2].")[0]).toEqual({ text: "Vacation days are 25 per year .", cites: [2] });
    expect(checkEvidence("", src(TEXT))).toEqual([]);
    expect(checkEvidence("Employees receive 25 vacation days every year.", [])[0].status).toBe("unsupported");
  });
});

describe("persisted embeddings (IndexedDB)", () => {
  beforeEach(async () => { resetDb(); await clearAll(); });
  const vec = (n: number) => new Float32Array([n, n / 2, 0.25]);
  it("round-trips vectors across a reopened connection, keyed by chunk id", async () => {
    await putVecs([{ id: "a:0:0", h: textHash("one"), v: vec(1) }, { id: "a:0:1", h: textHash("two"), v: vec(2) }]);
    resetDb(); // simulates a page reload: new connection, same stored data
    const got = await getVecs(["a:0:0", "a:0:1", "missing"]);
    expect([...got.keys()].sort()).toEqual(["a:0:0", "a:0:1"]);
    expect(Array.from(got.get("a:0:1")!.v)).toEqual([2, 1, 0.25]);
    expect(got.get("a:0:0")!.h).toBe(textHash("one"));
  });
  it("text hash changes with the text, so edited passages are never served stale", () => {
    expect(textHash("one")).not.toBe(textHash("two"));
    expect(textHash("one")).toBe(textHash("one"));
    expect(textHash("x")).toContain("all-MiniLM-L6-v2");
  });
  it("deleting a document removes only its own vectors; clearAll wipes the rest", async () => {
    await putVecs([{ id: "a:0:0", h: "h", v: vec(1) }, { id: "ab:0:0", h: "h", v: vec(2) }, { id: "b:0:0", h: "h", v: vec(3) }]);
    await putDoc({ id: "a", name: "A", folder: "", tags: [], pages: [{ text: "x" }], addedAt: 1 });
    await deleteDoc("a");
    expect(await listDocs()).toEqual([]);
    expect([...(await getVecs(["a:0:0", "ab:0:0", "b:0:0"])).keys()].sort()).toEqual(["ab:0:0", "b:0:0"]);
    await clearAll();
    expect((await getVecs(["ab:0:0", "b:0:0"])).size).toBe(0);
  });
  it("empty input is a no-op", async () => { await putVecs([]); expect((await getVecs([])).size).toBe(0); });
});
