import { describe, it, expect } from "vitest";
import { blocks, docTitle } from "../src/lib/doc-text";
import { groupQuestions } from "../src/lib/analytics";

describe("document reading view", () => {
  it("turns Markdown headings into headings without their marks", () => {
    expect(blocks("# Handbook\n\n## Hours\nNine to five.")).toEqual([{ h: 1, text: "Handbook" }, { h: 2, text: "Hours" }, { h: 0, text: "Nine to five." }]);
  });
  it("titles a document by its heading, else by a readable file name", () => {
    expect(docTitle("a-b.md", "# Real Title\ntext")).toBe("Real Title");
    expect(docTitle("Travel-Policy_2026.pdf", "text")).toBe("Travel Policy 2026");
  });
});

describe("content gaps", () => {
  it("groups repeats with a count, most asked first", () => {
    expect(groupQuestions(["a?", "B?", undefined, "b?"])).toEqual([{ q: "b?", n: 2 }, { q: "a?", n: 1 }]);
  });
});
