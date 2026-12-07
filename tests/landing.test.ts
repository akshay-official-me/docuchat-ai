// @vitest-environment node
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Landing from "../src/app/page";
import { SAMPLE_DOC } from "../src/lib/demo";

describe("landing page", () => {
  const html = renderToStaticMarkup(createElement(Landing));
  it("quotes only lines that are in the sample handbook", () => {
    const page = html.slice(html.indexOf("<article"), html.indexOf("</article>"));
    const lines = [...page.matchAll(/<mark class="cite">(.*?)<\/mark>/g)].map((m) => m[1]);
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) expect(SAMPLE_DOC).toContain(l);
  });
  it("shows no repository or research-file wording", () => {
    expect(html.replace(/<[^>]+>/g, " ")).not.toMatch(/\brepo\b|research|\.md\b/i);
  });
});
