import { test, expect } from "@playwright/test";

test("onboarding seeds two answered questions (no errors)", async ({ page }) => {
  await page.goto("/login/");
  await page.getByRole("button", { name: /Continue as Maya/ }).click();
  await page.waitForURL(/workspace/);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByText("Workspace ready.")).toBeVisible();
  await expect(page.getByText("How much is the home office stipend?").first()).toBeVisible({ timeout: 15000 });
  await page.getByRole("link", { name: "History" }).first().click();
  await expect(page.getByText("How much is the home office stipend?").first()).toBeVisible();
  await expect(page.getByText("Add a document first")).toHaveCount(0);
  await expect(page.getByText("0 documents")).toHaveCount(0);
});
