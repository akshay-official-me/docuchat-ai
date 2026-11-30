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
