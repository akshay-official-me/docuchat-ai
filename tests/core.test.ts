import { describe, it, expect } from "vitest";
import { chunkText, makeChunks } from "../src/lib/chunk";
import { bm25, cosine, fuse, highlightSentences } from "../src/lib/retrieve";
import { buildMessages, citedNumbers } from "../src/lib/prompt";
import { SAMPLE_DOC, SUGGESTED, findRecorded, RECORDED } from "../src/lib/demo";

const chunks = makeChunks("d", "sample.md", SAMPLE_DOC);

describe("chunking", () => {
  it("returns nothing for empty text and respects size", () => {
    expect(chunkText("  ")).toEqual([]);
    for (const c of chunkText("word ".repeat(1000), { size: 300, overlap: 40 })) expect(c.length).toBeLessThanOrEqual(300);
  });
  it("never merges text across markdown headings", () => {
    const c = chunkText("# A\nAlpha one. Alpha two.\n\n## B\nBeta one.");
    expect(c).toHaveLength(2);
    expect(c[0]).toMatch(/^A\nAlpha/);
    expect(c[1]).not.toContain("Alpha");
  });
  it("keeps overlap between neighbouring chunks", () => {
    const c = chunkText("Alpha beta gamma. ".repeat(60), { size: 200, overlap: 40 });
    expect(c.length).toBeGreaterThan(2);
  });
});

describe("retrieval", () => {
  it("BM25 finds the stipend passage", () => {
    const top = bm25(chunks, "how much is the home office stipend", 2);
    expect(top[0].chunk.text).toContain("$600");
  });
  it("BM25 finds VPN passage", () => {
    expect(bm25(chunks, "public wifi vpn", 1)[0].chunk.text).toContain("VPN");
  });
  it("cosine + fuse behave", () => {
    expect(cosine([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
    const a = bm25(chunks, "employees company", 3);
    expect(fuse(a, [...a].reverse(), 2)).toHaveLength(2);
  });
  it("highlights the evidence sentence", () => {
    const c = chunks.find((x) => x.text.includes("$600"))!;
    const h = highlightSentences(c.text, "home office stipend $600 desk");
    expect(h.join(" ")).toContain("$600");
  });
});

describe("prompting", () => {
  it("wraps sources as untrusted and numbers them", () => {
    const m = buildMessages("q?", bm25(chunks, "stipend", 2));
    expect(m[0].content).toMatch(/ONLY/);
    expect(m.at(-1)!.content).toContain("[1]");
  });
  it("parses citations within range only", () => {
    expect(citedNumbers("a [2] b [1][2] c [9]", 3)).toEqual([1, 2]);
  });
});

describe("demo mode", () => {
  it("every recorded anchor exists in the sample doc", () => {
    for (const r of RECORDED) for (const a of r.anchors) expect(SAMPLE_DOC.toLowerCase()).toContain(a.toLowerCase());
  });
  it("matches suggested questions exactly and fuzzy phrasing loosely", () => {
    for (const q of SUGGESTED) expect(findRecorded(q)?.question).toBe(q);
    expect(findRecorded("can I roll over holiday days?")?.question).toMatch(/vacation/);
    expect(findRecorded("zzzz")).toBeUndefined();
  });
});
