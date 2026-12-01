import { expect, test } from "vitest";
import { bm25 } from "@/lib/retrieve";
import { confidence, isNotFound } from "@/lib/answering";
import { makeChunks } from "@/lib/chunk";
import { SAMPLE_DOC, SAMPLE_NAME } from "@/lib/demo";
import { SEC_DOC, SEC_NAME, MSA_DOC, MSA_NAME } from "@/lib/seed-docs";

const chunks = [[SAMPLE_NAME, SAMPLE_DOC], [SEC_NAME, SEC_DOC], [MSA_NAME, MSA_DOC]].flatMap(([n, t], i) => makeChunks("d" + i, n, t, 1, 0));
const conf = (q: string) => confidence(q, bm25(chunks, q));

test("remote-days-per-week is not found (unit 'week' absent from passages)", () => {
  expect(isNotFound(conf("How many remote days per week are allowed?"))).toBe(true);
});
test("real sample questions still answer", () => {
  expect(isNotFound(conf("How much is the home office stipend?"))).toBe(false);
  expect(isNotFound(conf("Can I carry over unused vacation days?"))).toBe(false);
});
