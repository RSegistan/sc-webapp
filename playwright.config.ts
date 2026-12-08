import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL;
if (!baseURL) throw new Error("Run Playwright with npm run test:e2e to start an isolated database.");

export default defineConfig({
  testDir: "./tests",
  use: { ...devices["Desktop Chrome"], baseURL, trace: "retain-on-failure" },
  workers: 1,
  webServer: {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${new URL(baseURL).port}`,
    url: baseURL,
    timeout: 60_000,
  },
});
