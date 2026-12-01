import { test, expect, type Page } from "@playwright/test";
import { ask, upload } from "./helpers";

const HR = "Employees receive 25 vacation days every year. Unused vacation days can be carried over up to five days. Sick leave is unlimited.";
const FIN = "The quarterly budget for marketing is forty thousand euros. Invoices must be paid within thirty days of receipt.";

/** Replaces the CDN embedding model with a tiny deterministic stub that records every text it is asked to embed. */
async function stubEmbedder(page: Page) {
  await page.route("https://cdn.jsdelivr.net/**", (r) => r.fulfill({
    contentType: "application/javascript", headers: { "access-control-allow-origin": "*" },
    body: `export async function pipeline(){ return async (t)=>{ const a=Array.isArray(t)?t:[t]; (globalThis.__embedded=globalThis.__embedded||[]).push(...a);
      const d=8, data=new Float32Array(a.length*d); a.forEach((s,i)=>{ for(let j=0;j<d;j++) data[i*d+j]=((s.charCodeAt(j%s.length)||0)%7+1)/10; }); return {data,dims:[a.length,d]}; }; }`,
  }));
}

test("evidence panel: supported sentences, heuristic label, expandable detail", async ({ page }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await ask(page, "How many vacation days do employees receive?");
  const ev = page.getByTestId("evidence");
  await expect(ev).toBeVisible();
  await expect(page.getByTestId("evidence-summary")).toContainText(/1 of 1 sentence supported|supported/);
  await ev.getByText("Answer evidence").click();
  await expect(ev.getByText(/Heuristic word-overlap check/)).toBeVisible();
  await expect(ev.getByText(/not a model probability/)).toBeVisible();
  await expect(ev.getByTestId("claim-supported").first()).toContainText("✔ Supported");
  await expect(ev.getByText(/best match: source 1/).first()).toBeVisible();
});

test("evidence panel is absent for 'not found' answers", async ({ page }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await ask(page, "Who won the football world cup in Brazil?");
  await expect(page.getByText("Not found in the selected documents.")).toBeVisible();
  await expect(page.getByTestId("evidence")).toHaveCount(0);
});

test("embeddings are saved in the browser: reopening skips re-embedding the document", async ({ page }) => {
  await stubEmbedder(page);
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await expect(page.getByText(/saved for next time/)).toBeVisible();
  expect(await page.evaluate(() => (globalThis as unknown as { __embedded?: string[] }).__embedded?.length ?? 0)).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByText("hr-policy.txt")).toBeVisible();
  await expect(page.getByText(/reused 1 saved passage embedding/)).toBeVisible();
  expect(await page.evaluate(() => (globalThis as unknown as { __embedded?: string[] }).__embedded?.length ?? 0)).toBe(0);
  await ask(page, "How many vacation days do employees receive?");
  await expect(page.getByText(/25 vacation days/).first()).toBeVisible();
  // only the question itself was embedded, never the stored passages
  expect(await page.evaluate(() => (globalThis as unknown as { __embedded?: string[] }).__embedded ?? [])).toEqual(["How many vacation days do employees receive?"]);
});

test("guided tour: keyboard accessible, follows progress, dismissal is remembered", async ({ page }) => {
  await page.goto("/");
  const tour = page.getByTestId("onboarding");
  await expect(tour).toBeVisible();
  await expect(page.getByTestId("onboarding-title")).toHaveText("Load the sample handbook");
  await tour.getByRole("button", { name: "Load the sample" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("onboarding-title")).toHaveText("Ask a question");
  await tour.getByRole("button", { name: "Ask a sample question" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("onboarding-title")).toHaveText("Check the evidence");
  await page.getByRole("button", { name: "Show source 1" }).first().click();
  await expect(tour.getByText(/You opened a source/)).toBeVisible();
  await tour.getByRole("button", { name: "Dismiss the guided tour" }).focus();
  await page.keyboard.press("Enter");
  await expect(tour).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Chat with your documents").first()).toBeVisible();
  await expect(page.getByTestId("onboarding")).toHaveCount(0);
});

test("chat scope: ask about one folder only", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("docuchat-onboarding-dismissed", "1"));
  for (const [name, text, folder] of [["hr-policy.txt", HR, "People"], ["finance.txt", FIN, "Finance"]]) {
    await upload(page, name, text);
    await page.getByRole("button", { name: `Rename or organise ${name}` }).click();
    await page.locator('input[id$="-f"]').fill(folder);
    await page.getByRole("button", { name: "Save", exact: true }).click();
  }
  const scope = page.getByTestId("scope");
  await expect(scope.getByRole("button", { name: "All documents" })).toHaveAttribute("aria-pressed", "true");
  await scope.getByRole("button", { name: /Finance/ }).click();
  await expect(scope.getByRole("button", { name: /Finance/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Questions use only documents in folder “Finance”.")).toBeVisible();
  await expect(page.getByLabel("Ask a question about your documents")).toHaveAttribute("placeholder", /folder “Finance”/);
  await ask(page, "How many vacation days do employees receive?");
  await expect(page.getByText("Not found in the selected documents.").first()).toBeVisible();
  await ask(page, "What is the marketing budget?");
  await expect(page.getByText(/forty thousand euros/).first()).toBeVisible();
  await scope.getByRole("button", { name: "All documents" }).click();
  await ask(page, "How many vacation days do employees receive?");
  await expect(page.getByText(/25 vacation days/).last()).toBeVisible();
});

// axe + 44px on the new UI (tour, scope buttons, evidence panel open). Chromium only: axe crashes headless Firefox on this host.
import AxeBuilder from "@axe-core/playwright";
for (const theme of ["light", "dark"] as const) for (const width of [360, 1280]) {
  test(`new UI: axe 0 violations and 44px targets, ${theme} ${width}px`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "axe crashes headless Firefox on this host");
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    await page.goto("/");
    if (theme === "dark") await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.getByRole("checkbox", { name: /Semantic search/ }).uncheck();
    const scan = async (label: string) => {
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target).join("|")}`)).toEqual([]);
    };
    await scan("tour step 1");
    await upload(page, "hr-policy.txt", HR);
    await upload(page, "finance.txt", FIN);
    await page.getByRole("button", { name: "Rename or organise finance.txt" }).click();
    await page.locator('input[id$="-f"]').fill("Finance");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await ask(page, "What is the marketing budget?");
    await page.getByTestId("evidence").getByText("Answer evidence").click();
    await page.getByTestId("scope").getByRole("button", { name: /Finance/ }).click();
    await expect(page.getByTestId("claim-supported").first()).toBeVisible();
    await scan("tour step 2 + scope + evidence open");
    const small = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll<HTMLElement>("button, summary, a[href], select, input:not([type=checkbox]):not([type=file])").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || el.closest(".sr-only") || /^Show source/.test(el.getAttribute("aria-label") ?? "")) return;
        if (r.height < 43.5) out.push(`${el.tagName} ${(el.getAttribute("aria-label") ?? el.textContent ?? "").slice(0, 30)} h=${Math.round(r.height)}`);
      });
      return out;
    });
    expect(small).toEqual([]);
  });
}
