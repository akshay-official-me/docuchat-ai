import { defineConfig } from "@playwright/test";
const live = process.env.BASE_URL; // e.g. BASE_URL=https://docuchat-ai.pages.dev npx playwright test --project=chromium
export default defineConfig({
  testDir: "e2e",
  webServer: live ? undefined : { command: "npx --yes serve out -l 4273", url: "http://localhost:4273", reuseExistingServer: true, timeout: 60_000 },
  use: { baseURL: live ?? "http://localhost:4273" },
  // WebKit is not listed: it needs system libs (gtk4, gstreamer) unavailable on the build host.
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
});
