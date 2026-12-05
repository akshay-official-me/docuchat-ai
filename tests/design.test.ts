// @vitest-environment node
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Answer } from "../src/components/answer";
import { resolveImportUrl, IMPORT_HOSTS, ImportBlocked } from "../src/lib/url-import";

describe("answer rendering", () => {
  const html = (t: string, cite = true) => renderToStaticMarkup(createElement(Answer, { text: t, onCite: cite ? () => {} : undefined }));
  it("leaves no space between the word, the citation chip and the full stop", () => {
    const h = html("Employees may work remotely [1].");
    expect(h).toContain("remotely<button");
    expect(h).toMatch(/<\/button>\.<\/span><\/p>$/); // word, chip and full stop share one unbreakable span
    expect(h).not.toMatch(/ <button/);
  });
  it("same for the read-only (shared) rendering", () => {
    expect(html("Ten days [2].", false)).toContain("days<sup");
  });
  it("keeps spaces between words and handles bold", () => {
    const h = html("**Ten** days [1] and more [2].");
    expect(h).toContain(`<strong>Ten</strong> <span class="whitespace-nowrap">days<button`);
    expect(h).toContain(`</button></span> and <span class="whitespace-nowrap">more<button`);
  });
  it("citation buttons keep an accessible name", () => {
    expect(html("x [3].")).toContain('aria-label="Show source 3"');
  });
});

describe("URL import allow-list (matches connect-src in public/_headers)", () => {
  it("accepts allow-listed hosts and maps Wikipedia articles to the CORS-enabled REST endpoint", () => {
    expect(resolveImportUrl("https://raw.githubusercontent.com/a/b/main/x.md").host).toBe("raw.githubusercontent.com");
    expect(resolveImportUrl("https://en.wikipedia.org/wiki/Remote_work").toString()).toBe("https://en.wikipedia.org/api/rest_v1/page/html/Remote_work");
  });
  it("refuses other hosts with the paste-text fallback, and non-https", () => {
    expect(() => resolveImportUrl("https://example.com/a")).toThrow(ImportBlocked);
    expect(() => resolveImportUrl("http://raw.githubusercontent.com/a")).toThrow(/https/);
    expect(() => resolveImportUrl("nope")).toThrow(/valid URL/);
  });
  it("every allow-listed host is in the CSP", async () => {
    const csp = (await import("node:fs")).readFileSync("public/_headers", "utf8");
    for (const h of IMPORT_HOSTS) expect(csp).toContain(`https://${h}`);
    expect(csp).not.toMatch(/connect-src[^;]*\shttps:(;|\s)/);
  });
});

describe("evidence claim text", () => {
  it("has no space before punctuation once citation markers are removed", async () => {
    const { claimsOf } = await import("../src/lib/evidence");
    const c = claimsOf("You get a stipend for a desk or monitor [1]. Receipts are due in 30 days [2].");
    expect(c.map((x) => x.text)).toEqual(["You get a stipend for a desk or monitor.", "Receipts are due in 30 days."]);
  });
});
