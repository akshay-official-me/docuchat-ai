import { defineConfig } from "@playwright/test";
const live = process.env.BASE_URL; // e.g. BASE_URL=https://docuchat-ai.pages.dev npx playwright test --project=chromium
export default defineConfig({
  testDir: "e2e",
  webServer: live ? undefined : { command: "node e2e/serve.mjs", url: "http://localhost:4273", reuseExistingServer: true, timeout: 60_000 },
  use: { baseURL: live ?? "http://localhost:4273" },
  // WebKit is not listed: it needs system libs (gtk4, gstreamer) unavailable on the build host.
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
});
