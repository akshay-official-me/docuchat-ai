import { test, expect } from "@playwright/test";

test("demo mode: sample doc → cited answer with highlighted source", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "How much is the home office stipend?" }).click();
  await expect(page.getByText("one-time home office stipend of", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Sources")).toBeVisible();
  await expect(page.locator("mark.cite").first()).toBeVisible();
  await page.getByRole("button", { name: "Show source 1" }).first().click();
});

test("upload a text file and ask in demo mode (extractive fallback)", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("file-input").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("The launch date is March 3rd. The budget is 40k euros.") });
  await expect(page.getByText("notes.txt")).toBeVisible();
  await page.getByLabel("Ask a question about your documents").fill("What is the budget?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByText("budget is 40k euros").first()).toBeVisible();
});

test("theme toggle and BYOK privacy note", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /switch to dark mode/i }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("radio", { name: /own key/i }).click();
  await expect(page.getByText(/never saved, logged or sent anywhere except/i)).toBeVisible();
});

test("360px: no horizontal overflow with a document loaded and a chat; tap targets >= 32px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await page.getByRole("button", { name: "How much is the home office stipend?" }).click();
  await expect(page.locator("mark.cite").first()).toBeVisible();
  await page.getByTestId("file-input").setInputFiles({ name: "a-very-long-file-name-without-any-spaces-for-overflow-testing-1234567890.txt", mimeType: "text/plain", buffer: Buffer.from("One short passage about the budget being forty thousand euros in total.") });
  await expect(page.getByText(/1 passage\b/)).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
  for (const loc of [page.getByRole("button", { name: /^Remove / }).first(), page.getByRole("button", { name: "Show source 1" }).first()]) {
    const box = await loc.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(32);
  }
  const cb = page.getByRole("checkbox", { name: /Semantic search/ });
  const cbBox = await cb.boundingBox();
  expect(cbBox!.width).toBeGreaterThanOrEqual(24);
  const labelBox = await page.locator("label", { has: cb }).boundingBox();
  expect(labelBox!.height).toBeGreaterThanOrEqual(44);
});
