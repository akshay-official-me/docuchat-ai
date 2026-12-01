import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  webServer: { command: "npx --yes serve out -l 4273", url: "http://localhost:4273", reuseExistingServer: true, timeout: 60_000 },
  use: { baseURL: "http://localhost:4273" },
  // WebKit is not listed: it needs system libs (gtk4, gstreamer) unavailable on the build host.
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
});
