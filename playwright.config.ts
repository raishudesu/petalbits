import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3, // More makes the game too slow to play.
  timeout: 60_000,
  use: { baseURL: "http://localhost:3210", channel: "chrome", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: { command: "pnpm start --port 3210", url: "http://localhost:3210", reuseExistingServer: false },
});
