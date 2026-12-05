import { test, expect } from "@playwright/test";

test("the demo is preloaded once: history is answered, and clearing the chat is respected", async ({ page }) => {
  await page.goto("/login/");
  await page.getByRole("button", { name: /Continue as Maya/ }).click();
  await expect(page.getByRole("heading", { name: "How much is the home office stipend?" })).toBeVisible({ timeout: 15000 });
  await page.goto("/workspace/history/");
  await expect(page.getByText("parental leave policy in Germany").first()).toBeVisible();
  await expect(page.getByText("Add a document first")).toHaveCount(0);
  await page.goto("/workspace/");
  await page.getByRole("button", { name: "Clear chat" }).click();
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Try one of these" })).toBeVisible();
});
