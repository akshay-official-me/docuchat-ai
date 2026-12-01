import { test, expect } from "@playwright/test";
import { ask, upload } from "./helpers";

const TXT = "Employees receive 25 vacation days every year. Sick leave is unlimited and tracked.";

test("QA design fixes: answer before library at 360px, 44px checkbox targets, no space before the full stop", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("checkbox", { name: /Semantic search/ }).uncheck();
  await upload(page, "a.txt", TXT);
  await upload(page, "b.txt", "The budget for marketing is forty thousand euros this quarter.");
  await ask(page, "How many vacation days?");
  const answer = page.getByRole("article").first();
  await expect(answer.getByText(/25 vacation days/).first()).toBeVisible();
  // 1. on a phone the answer comes before the library, not after it
  const [ay, ly] = await Promise.all([answer.boundingBox(), page.locator("#library").boundingBox()]);
  expect(ay!.y, "answer above library").toBeLessThan(ly!.y);
  // 2. every checkbox is itself a 44px target (the input, not just its label)
  for (const cb of await page.getByRole("checkbox").all()) {
    const b = await cb.boundingBox();
    expect(b!.width, await cb.getAttribute("aria-label") ?? "semantic").toBeGreaterThanOrEqual(43.5);
    expect(b!.height).toBeGreaterThanOrEqual(43.5);
  }
  // 3. no stray space before punctuation in the rendered answer or the evidence sentences
  const txt = (await answer.locator("p.prose-answer").first().innerText()).replace(/\s+/g, " ");
  expect(txt, txt).not.toMatch(/\s[.,;:!?]/);
  await answer.getByTestId("evidence").locator("summary").click();
  for (const t of await answer.getByTestId("evidence").locator("li p.serif").allInnerTexts()) expect(t).not.toMatch(/\s[.,;:!?]/);
  // 4. citation chips never grow the line box beyond a normal line
  const lh = await answer.locator("p.prose-answer").first().evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
  const h = (await answer.locator("p.prose-answer").first().boundingBox())!.height;
  const lines = Math.round(h / lh);
  expect(Math.abs(h - lines * lh), `paragraph ${h}px vs ${lines} lines of ${lh}px`).toBeLessThan(4);
});

test("evidence panel uses distinct shapes plus text, not colour alone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("checkbox", { name: /Semantic search/ }).uncheck();
  await upload(page, "a.txt", TXT);
  await ask(page, "How many vacation days?");
  await page.getByTestId("evidence").locator("summary").click();
  await expect(page.getByTestId("claim-supported").first().locator("svg path").first()).toBeVisible();
  await expect(page.getByTestId("claim-supported").first()).toContainText("Supported");
});
