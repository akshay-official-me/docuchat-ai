// @vitest-environment node
import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { listDocs, putDoc, deleteDoc, loadChat, saveChat, clearAll, resetDb } from "../src/lib/db";
import { parseCsvRows, csvToPages } from "../src/lib/csv";
import { docxXmlToText, parseDocx } from "../src/lib/docx";
import { readZipEntry } from "../src/lib/zip";
import { coverage, confidence, isNotFound, extractiveAnswer, heuristicFollowUps, compareTerms } from "../src/lib/answering";
import { extractiveSummary, extractiveFaq, parseSummaryJson, parseFollowUps } from "../src/lib/summary";
import { encodeShare, decodeShare, toShared, validateShared, validateBackup, chatToMarkdown } from "../src/lib/share";
import { bm25 } from "../src/lib/retrieve";
import { makeChunks } from "../src/lib/chunk";
import { SAMPLE_DOC } from "../src/lib/demo";
import type { StoredDoc, Turn } from "../src/lib/types";

const chunks = makeChunks("d", "sample.md", SAMPLE_DOC);
const doc = (id: string, name: string): StoredDoc => ({ id, name, folder: "", tags: [], pages: [{ text: SAMPLE_DOC }], addedAt: Date.now() });
const turn = (q: string, a: string): Turn => ({ id: 1, q, a, state: "done", sources: bm25(chunks, q, 2), confidence: { level: "high", coverage: 1 } });

describe("library persistence (IndexedDB)", () => {
  beforeEach(async () => { resetDb(); await clearAll(); });
  it("stores, renames, deletes docs and keeps chat history", async () => {
    await putDoc(doc("a", "A.md")); await putDoc({ ...doc("b", "B.md"), addedAt: Date.now() + 5 });
    expect((await listDocs()).map((d) => d.name)).toEqual(["A.md", "B.md"]);
    await putDoc({ ...doc("a", "Renamed.md"), tags: ["hr"], folder: "Policies" });
    const a = (await listDocs()).find((d) => d.id === "a")!;
    expect([a.name, a.tags, a.folder]).toEqual(["Renamed.md", ["hr"], "Policies"]);
    await deleteDoc("b");
    expect(await listDocs()).toHaveLength(1);
    await saveChat([turn("q", "a")]);
    expect((await loadChat())[0].q).toBe("q");
  });
});

describe("CSV", () => {
  it("handles quotes, escaped quotes, embedded newlines and semicolons", () => {
    expect(parseCsvRows('a,b\n"x, y","say ""hi"""\n"l1\nl2",3\n')).toEqual([["a", "b"], ["x, y", 'say "hi"'], ["l1\nl2", "3"]]);
    expect(parseCsvRows("a;b\r\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("turns rows into self-describing lines", () => {
    const [p] = csvToPages("name,price\nWidget,9\nGadget,12");
    expect(p.text).toContain("Columns: name, price");
    expect(p.text).toContain("name: Gadget; price: 12");
  });
  it("rejects header-only and binary CSVs", () => {
    expect(() => csvToPages("name,price\n")).toThrow(/no data rows/);
    expect(() => csvToPages("a,b\n\n,\n")).toThrow(/no data rows/);
    expect(() => csvToPages("PK\u0003\u0004\u0000\u0000\u0000\u0000binary")).toThrow(/binary/);
  });
});

function storedZip(name: string, content: string): ArrayBuffer {
  const n = new TextEncoder().encode(name), c = new TextEncoder().encode(content);
  const lh = new Uint8Array(30 + n.length); const lv = new DataView(lh.buffer);
  lv.setUint32(0, 0x04034b50, true); lv.setUint16(26, n.length, true); lh.set(n, 30);
  const cd = new Uint8Array(46 + n.length); const cv = new DataView(cd.buffer);
  cv.setUint32(0, 0x02014b50, true); cv.setUint32(20, c.length, true); cv.setUint32(24, c.length, true); cv.setUint16(28, n.length, true); cv.setUint32(42, 0, true); cd.set(n, 46);
  const eo = new Uint8Array(22); const ev = new DataView(eo.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(10, 1, true); ev.setUint32(16, lh.length + c.length, true);
  const out = new Uint8Array(lh.length + c.length + cd.length + eo.length);
  out.set(lh, 0); out.set(c, lh.length); out.set(cd, lh.length + c.length); out.set(eo, lh.length + c.length + cd.length);
  return out.buffer;
}
describe("DOCX", () => {
  const xml = '<w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Leave policy</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Staff get 25 days &amp; </w:t></w:r><w:r><w:t>holidays.</w:t></w:r></w:p></w:body>';
  it("extracts headings and paragraphs", () => expect(docxXmlToText(xml)).toBe("## Leave policy\n\nStaff get 25 days & holidays."));
  it("reads word/document.xml out of a zip", async () => {
    expect(await readZipEntry(storedZip("missing", "x"), "word/document.xml")).toBeNull();
    const pages = await parseDocx(storedZip("word/document.xml", xml));
    expect(pages[0].text).toContain("Staff get 25 days");
    await expect(parseDocx(new ArrayBuffer(50))).rejects.toThrow(/valid ZIP/);
  });
});

describe("confidence and not-found", () => {
  it("is high for answerable questions and not-found for unrelated ones", () => {
    const good = bm25(chunks, "How much does home internet cost per month?", 4);
    expect(isNotFound(confidence("How much does home internet cost per month?", good))).toBe(false);
    const bad = bm25(chunks, "Who won the football world cup in Brazil?", 4);
    expect(isNotFound(confidence("Who won the football world cup in Brazil?", bad))).toBe(true);
    expect(coverage("", good)).toBe(0);
    expect(confidence("zebra quantum", []).level).toBe("none");
  });
  it("extractive answers quote the document with citations", () => {
    const hits = bm25(chunks, "carry over vacation days", 3);
    const a = extractiveAnswer("carry over vacation days", hits);
    expect(a).toMatch(/\[\d\]/); expect(a.toLowerCase()).toContain("vacation");
  });
  it("compare terms and follow-ups", () => {
    const x = bm25(chunks, "internet", 2), y = bm25(chunks, "vacation", 2);
    expect(compareTerms(x, y).shared).toBeInstanceOf(Array);
    const f = heuristicFollowUps([doc("d", "s")], x, ["What does the “Time off” section say?"]);
    expect(f.length).toBe(3); expect(f).not.toContain("What does the “Time off” section say?");
  });
});

describe("summaries", () => {
  it("builds summary, per-section key points and FAQ from headings", () => {
    const s = extractiveSummary(SAMPLE_DOC);
    expect(s.kind).toBe("extractive"); expect(s.summary.length).toBeGreaterThan(40);
    expect(s.points.some((p) => p.startsWith("Security:"))).toBe(true);
    expect(extractiveFaq(SAMPLE_DOC)[0].q).toMatch(/section say/);
  });
  it("falls back to keyword FAQ without headings", () => {
    const f = extractiveFaq("The rocket engine burns kerosene. The rocket engine was tested in March. Kerosene is stored in tanks near the engine.");
    expect(f.length).toBeGreaterThan(0);
  });
  it("validates AI JSON and follow-up lists", () => {
    expect(parseSummaryJson({ summary: "S", points: ["a", 3], faq: [{ q: "q", a: "a" }, { q: "" }] })).toMatchObject({ kind: "ai", points: ["a"], faq: [{ q: "q", a: "a" }] });
    expect(() => parseSummaryJson({})).toThrow();
    expect(parseFollowUps('Sure! ["What is the VPN rule?", "Who do I report to?", 4]')).toHaveLength(2);
    expect(parseFollowUps("nothing")).toEqual([]);
  });
});

describe("share and export", () => {
  it("round-trips a link payload and rejects junk", async () => {
    const enc = await encodeShare(toShared([turn("What?", "Because [1].")]));
    expect(enc).toMatch(/^[\w-]+$/);
    const dec = await decodeShare(enc);
    expect(dec.turns[0]).toMatchObject({ q: "What?", a: "Because [1]." });
    await expect(decodeShare("not-valid")).rejects.toBeTruthy();
    expect(() => validateShared({ v: 2 })).toThrow();
  });
  it("exports markdown with sources", () => {
    const md = chatToMarkdown([turn("How many vacation days?", "It is **25** [1].")]);
    expect(md).toContain("## How many vacation days?"); expect(md).toContain("**Sources**"); expect(md).toContain("sample.md");
  });
  it("sanitises backups", () => {
    const b = validateBackup({ kind: "docuchat-backup", docs: [{ id: "x", name: 5, tags: ["a", 1], pages: [{ text: "hi" }] }], turns: [{ id: 1, q: "q", a: "a", sources: [], state: "streaming" }] });
    expect(b.docs[0].name).toBe("Imported document"); expect(b.docs[0].tags).toEqual(["a"]); expect(b.turns[0].state).toBe("done");
    expect(() => validateBackup({})).toThrow();
  });
});
