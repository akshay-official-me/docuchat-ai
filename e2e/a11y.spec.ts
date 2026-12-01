import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { ask, upload } from "./helpers";

// axe-core crashes the headless Firefox on this host ("Page crashed" right after analyze), so axe runs on Chromium only.


for (const theme of ["light", "dark"] as const) for (const width of [360, 1280]) {
  test(`axe: 0 violations, ${theme} ${width}px (chat, library, dialogs)`, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "axe crashes headless Firefox on this host");
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
    await page.goto("/");
    if (theme === "dark") await page.evaluate(() => document.documentElement.classList.add("dark"));
    const scan = async (label: string) => {
      await page.waitForTimeout(400); // let colour transitions settle so contrast is measured on final colours
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target).join("|")}`)).toEqual([]);
    };
    await page.getByRole("checkbox", { name: /Semantic search/ }).uncheck(); // keep the headless host from loading the 23 MB model in every a11y run
    await scan("empty");
    await upload(page, "a.txt", "Employees receive 25 vacation days every year. Sick leave is unlimited and tracked.");
    await upload(page, "b.txt", "The budget for marketing is forty thousand euros this quarter.");
    await ask(page, "How many vacation days?");
    await expect(page.getByTestId("confidence")).toBeVisible();
    await page.getByRole("button", { name: "Rename or organise a.txt" }).click();
    await page.getByRole("button", { name: "Compare two documents" }).click();
    await scan("chat");
    for (const [name, open] of [
      ["Summary", () => page.getByRole("button", { name: /Summary and FAQ for a.txt/ }).click()],
      ["Source", () => page.getByRole("button", { name: /Open source 1/ }).click()],
      ["Share", () => page.getByRole("button", { name: "Share" }).click()],
      ["Help", () => page.getByRole("button", { name: "Keyboard shortcuts" }).click()],
      ["Import", () => page.getByRole("button", { name: "Web page / paste" }).click()],
    ] as const) {
      await open();
      await expect(page.getByRole("dialog")).toBeVisible();
      await scan(name);
      await page.keyboard.press("Escape");
    }
  });
}

test("touch targets: interactive controls are >= 44px in the chat view at 360px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await upload(page, "a.txt", "Employees receive 25 vacation days every year. Sick leave is unlimited and tracked.");
  await upload(page, "b.txt", "The budget for marketing is forty thousand euros this quarter.");
  await ask(page, "How many vacation days?");
  await expect(page.getByTestId("confidence")).toBeVisible();
  const small = await page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll<HTMLElement>("button, a[href], select, input:not([type=checkbox]):not([type=file]), textarea").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || el.closest(".sr-only") || getComputedStyle(el).position === "absolute" && el.className.includes("sr-only")) return;
      // Inline citation chips are 32px by design (inside running text); everything else must reach 44px.
      if (/^Show source/.test(el.getAttribute("aria-label") ?? "")) return;
      if (r.height < 43.5) out.push(`${el.tagName} ${(el.getAttribute("aria-label") ?? el.textContent ?? "").slice(0, 30)} h=${Math.round(r.height)}`);
    });
    return out;
  });
  expect(small).toEqual([]);
});
