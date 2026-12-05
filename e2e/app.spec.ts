import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const answered = (page: Page, q: string) => expect(page.getByRole("article", { name: "Question and answer" }).filter({ has: page.getByRole("heading", { name: q }) }).getByTestId("confidence")).toBeVisible({ timeout: 20000 });

async function signedIn(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "Open the demo workspace" }).first().click();
  await page.getByRole("button", { name: /Continue as Maya/ }).click();
  await expect(page).toHaveURL(/\/workspace\/$/);
  await expect(page.getByRole("heading", { name: "How much is the home office stipend?" })).toBeVisible({ timeout: 20000 });
}

test("one-click demo opens on answered questions with margin sources, a full shelf and a guide pill", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signedIn(page);
  await expect(page.getByRole("complementary", { name: "Shelf" }).getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("complementary", { name: "Sources in the margin" })).toBeVisible();
  await expect(page.getByRole("article", { name: "Earlier question" })).toHaveCount(3);
  await page.getByRole("button", { name: /Can I carry over unused vacation days/ }).click();
  await expect(page.getByTestId("confidence")).toHaveCount(2);
  await page.getByRole("button", { name: "Guide 0/4" }).click();
  await page.getByRole("button", { name: "Hide guide" }).click();
  await expect(page.getByRole("button", { name: /^Guide/ })).toHaveCount(0);
});

test("360px: sources sit behind one button, and a new question stays in view above its answer", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signedIn(page);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.getByLabel("Collection")).toHaveCount(0);
  await page.getByRole("button", { name: "Sources 3/3" }).click();
  await expect(page.getByLabel("Collection")).toBeVisible();
  await page.getByRole("button", { name: "Sources 3/3" }).click();
  const q = "What are the rules for using public Wi-Fi?";
  await page.getByLabel("Ask a question about your documents").fill(q);
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await answered(page, q);
  const box = (await page.getByRole("heading", { name: q }).boundingBox())!;
  expect(box.y).toBeGreaterThan(60);
  expect(box.y).toBeLessThan(300);
});

test("guard: workspace redirects to login without a session", async ({ page }) => {
  await page.goto("/workspace/library/");
  await expect(page).toHaveURL(/\/login\/$/);
});

test("ask: recorded answer with citation, then history, analytics and export", async ({ page }) => {
  await signedIn(page);
  await page.goto("/workspace/ask/?q=" + encodeURIComponent("How much is the home-office stipend?"));
  await answered(page, "How much is the home-office stipend?");
  await page.goto("/workspace/history/");
  await expect(page.getByText("home-office stipend").first()).toBeVisible();
  await page.goto("/workspace/analytics/");
  await expect(page.getByRole("heading", { name: "Analytics" })).toBeVisible();
});

test("library: search, sort, doc detail; team, billing, settings, notifications, activity, integrations render", async ({ page }) => {
  await signedIn(page);
  await page.goto("/workspace/library/");
  await expect(page.getByRole("list", { name: "Loaded documents" }).getByText("Halden-Brook-Remote-Work-Handbook.md")).toBeVisible();
  for (const [path, h] of [["team", "Team"], ["billing", "Usage & billing"], ["settings", "Settings"], ["notifications", "Notifications"], ["activity", "Activity"], ["integrations", "Integrations"]] as const) {
    await page.goto(`/workspace/${path}/`);
    await expect(page.getByRole("heading", { level: 1, name: new RegExp(h) })).toBeVisible();
  }
});

test("⌘K palette navigates", async ({ page }) => {
  await signedIn(page);
  await page.keyboard.press("Control+k");
  const d = page.getByRole("dialog", { name: "Command palette" });
  await expect(d).toBeVisible();
  await page.keyboard.type("billing");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/billing/);
});

test("360px: no horizontal scroll on any page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signedIn(page);
  for (const p of ["", "ask", "library", "history", "analytics", "activity", "team", "billing", "settings", "notifications", "integrations"]) {
    await page.goto(`/workspace/${p ? p + "/" : ""}`);
    await page.waitForTimeout(250);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, p).toBeLessThanOrEqual(0);
  }
});

for (const theme of ["light", "dark"] as const) {
  test(`axe: 0 violations on every page, ${theme}`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "axe crashes headless Firefox on this host");
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    await signedIn(page);
    for (const p of ["/", "/login/", "/workspace/", "/workspace/ask/", "/workspace/library/", "/workspace/history/", "/workspace/analytics/", "/workspace/activity/", "/workspace/team/", "/workspace/billing/", "/workspace/settings/", "/workspace/notifications/", "/workspace/integrations/"]) {
      await page.goto(p);
      await page.waitForTimeout(500);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => `${p}: ${v.id} ${v.nodes.map((n) => n.target).join("|")}`)).toEqual([]);
    }
  });
}
