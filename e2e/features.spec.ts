import { test, expect } from "@playwright/test";
import { ask, makeDocx, makePdf, upload } from "./helpers";

const HR = "Employees receive 25 vacation days every year. Unused vacation days can be carried over up to five days. Sick leave is unlimited.";
const FIN = "The quarterly budget for marketing is forty thousand euros. Invoices must be paid within thirty days of receipt.";

test("library persists across reload; rename, tag, folder, filter, delete", async ({ page }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await upload(page, "finance.txt", FIN);
  await expect(page.getByText("hr-policy.txt")).toBeVisible();
  await page.getByRole("button", { name: "Rename or organise hr-policy.txt" }).click();
  await page.getByLabel("Name", { exact: true }).fill("HR handbook.txt");
  await page.getByLabel("Folder", { exact: true }).fill("People");
  await page.getByLabel(/Tags/).fill("policy, 2026");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("HR handbook.txt")).toBeVisible();
  await page.reload();
  await expect(page.getByText("HR handbook.txt")).toBeVisible();
  await expect(page.getByText("#policy")).toBeVisible();
  await page.getByLabel("Folder", { exact: true }).selectOption("People");
  await expect(page.getByText("finance.txt")).toBeHidden();
  await page.getByLabel("Folder", { exact: true }).selectOption("");
  await page.getByLabel("Filter documents").fill("fin");
  await expect(page.getByText("HR handbook.txt")).toBeHidden();
  await page.getByLabel("Filter documents").fill("");
  await page.getByRole("button", { name: "Remove finance.txt" }).click();
  await page.reload();
  await expect(page.getByText("finance.txt")).toBeHidden();
  await expect(page.getByText("HR handbook.txt")).toBeVisible();
});

test("ask across selected documents only; chat history survives reload; markdown export", async ({ page }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await upload(page, "finance.txt", FIN);
  await expect(page.getByText("2 of 2 included")).toBeVisible();
  await ask(page, "What is the marketing budget?");
  await expect(page.getByText(/forty thousand euros/).first()).toBeVisible();
  await page.getByLabel("Include finance.txt in questions").uncheck();
  await ask(page, "What is the marketing budget?");
  await expect(page.getByText("Not found in the selected documents.").first()).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByText("What is the marketing budget?").first()).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export Markdown" }).click()]);
  const md = await (await import("node:fs/promises")).readFile(await dl.path(), "utf8");
  expect(md).toContain("## What is the marketing budget?");
  expect(md).toContain("forty thousand euros");
});

test("demo: unrelated question is 'not found' (no invented answer); confidence shown for answerable ones", async ({ page }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await ask(page, "Who won the football world cup in Brazil?");
  await expect(page.getByText("Not found in the selected documents.")).toBeVisible();
  await expect(page.getByText(/I couldn't find this/)).toBeVisible();
  await ask(page, "How many vacation days do employees receive?");
  await expect(page.getByTestId("confidence").last()).toContainText(/High|Medium/);
});

test("summary, key points and auto-FAQ in demo mode; ask FAQ question; follow-up chips", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load sample" }).click();
  await page.getByRole("button", { name: /Summary and FAQ for/ }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByRole("heading", { name: "Key points" })).toBeVisible();
  await expect(dlg.getByRole("heading", { name: "Auto-FAQ" })).toBeVisible();
  await expect(dlg.getByText(/no AI used/)).toBeVisible();
  await dlg.getByRole("button", { name: "Ask this in chat" }).first().click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.locator("article").first()).toBeVisible();
  await expect(page.getByText("Suggested follow-ups")).toBeVisible();
  const chip = page.locator("article").last().getByRole("button", { name: /^What does the “[^”]+” section say\?$/ }).first();
  await chip.click();
  await expect(page.locator("article")).toHaveCount(2);
});

test("regenerate and edit & resend", async ({ page }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await ask(page, "How many vacation days?");
  await expect(page.getByText("25 vacation days").first()).toBeVisible();
  await page.getByRole("button", { name: /Regenerate/ }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.getByText("25 vacation days").first()).toBeVisible();
  await page.getByRole("button", { name: /Edit and resend/ }).click();
  await page.getByLabel("Edit your question").fill("Is sick leave limited?");
  await page.getByRole("button", { name: "Resend" }).click();
  await expect(page.getByText("Is sick leave limited?").first()).toBeVisible();
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.getByText(/Sick leave is unlimited/).first()).toBeVisible();
});

test("PDF: page numbers in sources and the in-document viewer", async ({ page }) => {
  await page.goto("/");
  await upload(page, "report.pdf", makePdf(["Page one talks about apples and oranges only.", "Page two explains that the reactor temperature limit is nine hundred kelvin."]), "application/pdf");
  await expect(page.getByText("report.pdf")).toBeVisible();
  await ask(page, "What is the reactor temperature limit?");
  await expect(page.getByText(/report\.pdf · p\.2/).first()).toBeVisible();
  await page.getByRole("button", { name: "Open source 1 in the document" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByRole("heading", { name: /page 2/ })).toBeVisible();
  await expect(dlg.locator("mark.cite").first()).toBeVisible();
  await dlg.getByRole("button", { name: /Previous/ }).click();
  await expect(dlg.getByText(/apples and oranges/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("DOCX and CSV import", async ({ page }) => {
  await page.goto("/");
  await upload(page, "policy.docx", makeDocx([{ text: "Travel", heading: true }, { text: "Flights must be booked fourteen days ahead of departure." }]), "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  await upload(page, "prices.csv", "product,price\nWidget,9\nGadget,12\n", "text/csv");
  await expect(page.getByText("policy.docx")).toBeVisible();
  await expect(page.getByText("prices.csv")).toBeVisible();
  await ask(page, "When must flights be booked?");
  await expect(page.getByText(/fourteen days/).first()).toBeVisible();
  await ask(page, "What is the price of the Gadget product?");
  await expect(page.getByText(/price: 12/).first()).toBeVisible();
});

test("web page import: success, CORS failure with paste fallback", async ({ page }) => {
  await page.route("https://raw.githubusercontent.com/acme/rockets/main/article", (r) => r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<html><head><title>Rocket facts</title></head><body><nav>menu</nav><article><h1>Rocket facts</h1><p>The rocket engine burns liquid kerosene and oxygen for ten minutes.</p></article></body></html>" }));
  await page.route("https://blocked.example/**", (r) => r.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Web page / paste" }).click();
  await page.getByLabel("Web page address").fill("https://blocked.example/x");
  await page.getByRole("button", { name: "Import page" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(/Paste text|paste box/);
  await page.getByLabel("Web page address").fill("https://raw.githubusercontent.com/acme/rockets/main/article");
  await page.getByRole("button", { name: "Import page" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Rocket facts", { exact: true })).toBeVisible();
  await ask(page, "What does the rocket engine burn?");
  await expect(page.getByText(/liquid kerosene/).first()).toBeVisible();
  await page.getByRole("button", { name: "Web page / paste" }).click();
  await page.getByPlaceholder("Title (optional)").fill("My notes");
  await page.getByLabel("Text to add").fill("Remember that the office plants are watered every Thursday morning.");
  await page.getByRole("button", { name: "Add text" }).click();
  await expect(page.getByText("My notes", { exact: true })).toBeVisible();
});

test("compare two documents", async ({ page }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await upload(page, "finance.txt", FIN);
  await page.getByRole("button", { name: "Compare two documents" }).click();
  await page.getByLabel("Document A").selectOption({ label: "hr-policy.txt" });
  await page.getByLabel("Document B").selectOption({ label: "finance.txt" });
  await ask(page, "What is said about days?");
  await expect(page.getByText(/Comparing “hr-policy.txt” with “finance.txt”/)).toBeVisible();
  await expect(page.getByText(/vacation days/).locator("visible=true").first()).toBeVisible();
  await expect(page.getByText(/thirty days/).locator("visible=true").first()).toBeVisible();
  await expect(page.getByText(/side-by-side extractive comparison/)).toBeVisible();
});

test("keyboard shortcuts: / focuses, ? opens help, Ctrl+Enter sends", async ({ page }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("/");
  await expect(page.getByLabel("Ask a question about your documents")).toBeFocused();
  await page.keyboard.type("How many vacation days?");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByText("25 vacation days").first()).toBeVisible();
  await page.locator("body").click({ position: { x: 5, y: 5 } });
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("share: read-only link, JSON export and import", async ({ page, context }) => {
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await ask(page, "How many vacation days?");
  await expect(page.getByText("25 vacation days").first()).toBeVisible();
  await page.getByRole("button", { name: "Share" }).click();
  const link = await page.getByLabel("Share link").inputValue();
  expect(link).toContain("#s=");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download JSON" }).click()]);
  const file = await dl.path();
  const p2 = await context.newPage();
  await p2.goto(link);
  await expect(p2.getByText("Read-only shared conversation")).toBeVisible();
  await expect(p2.getByText("How many vacation days?")).toBeVisible();
  await expect(p2.getByText(/vacation days/).first()).toBeVisible();
  await p2.close();
  const fresh = await (await page.context().browser()!.newContext()).newPage();
  await fresh.goto(new URL("/", link).toString());
  await fresh.getByRole("button", { name: "Import / backup" }).click();
  await fresh.getByTestId("backup-input").setInputFiles(file);
  await expect(fresh.getByText("hr-policy.txt").first()).toBeVisible();
  await expect(fresh.getByText("How many vacation days?").first()).toBeVisible();
});

test("BYOK (mocked provider): streaming, Stop, AI follow-ups, summary", async ({ page }) => {
  const sse = (t: string) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`;
  let calls = 0;
  await page.route("https://api.openai.com/v1/chat/completions", async (r) => {
    const body = JSON.parse(r.request().postData() ?? "{}");
    calls++;
    if (body.stream) return r.fulfill({ status: 200, contentType: "text/event-stream", body: sse("Employees get **25** days [1].") + "data: [DONE]\n\n" });
    const sys = String(body.messages?.[0]?.content ?? "");
    const content = sys.includes("follow-up") ? '["Can unused days be carried over?","Is sick leave limited?","Who approves leave?"]'
      : '{"summary":"AI summary text.","points":["P1","P2"],"faq":[{"q":"Q1?","a":"A1"}]}';
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content } }] }) });
  });
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await page.getByRole("radio", { name: /own key/i }).click();
  await page.getByLabel("API key").fill("sk-test-not-real");
  await ask(page, "How many vacation days?");
  await expect(page.getByText(/Employees get/).first()).toBeVisible();
  await expect(page.getByText("AI-suggested")).toBeVisible();
  await expect(page.getByRole("button", { name: "Can unused days be carried over?" })).toBeVisible();
  await page.getByRole("button", { name: /Summary and FAQ for/ }).click();
  await expect(page.getByRole("dialog").getByText("AI summary text.")).toBeVisible();
  await expect(page.getByRole("dialog").getByText(/Generated by your AI model/)).toBeVisible();
  expect(calls).toBeGreaterThanOrEqual(3);
});

test("BYOK: Stop ends a slow stream", async ({ page }) => {
  await page.route("https://api.openai.com/v1/chat/completions", async (r) => {
    if (JSON.parse(r.request().postData() ?? "{}").stream) await new Promise((res) => setTimeout(res, 4000));
    await r.fulfill({ status: 200, contentType: "text/event-stream", body: `data: ${JSON.stringify({ choices: [{ delta: { content: "late" } }] })}\n\n` }).catch(() => {});
  });
  await page.goto("/");
  await upload(page, "hr-policy.txt", HR);
  await page.getByRole("radio", { name: /own key/i }).click();
  await page.getByLabel("API key").fill("sk-test-not-real");
  await ask(page, "How many vacation days?");
  await page.getByRole("button", { name: /Stop/ }).click();
  await expect(page.getByText("Generation stopped.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ask", exact: true })).toBeVisible();
});

test("header-only and binary CSVs are rejected with a clear message", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("file-input").setInputFiles({ name: "empty.csv", mimeType: "text/csv", buffer: Buffer.from("name,price\n") });
  await expect(page.getByText(/header row but no data rows/)).toBeVisible();
  await expect(page.getByText("empty.csv", { exact: true })).toHaveCount(0);
  await page.getByTestId("file-input").setInputFiles({ name: "blob.csv", mimeType: "text/csv", buffer: Buffer.from([0x50, 0x4b, 3, 4, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 0]) });
  await expect(page.getByText(/looks binary/)).toBeVisible();
});
