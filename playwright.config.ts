import { defineConfig, devices } from "@playwright/test";
import { getE2eEnv } from "./lib/env";

const { E2E_BASE_URL: baseURL } = getE2eEnv();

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
