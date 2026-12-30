import { defineConfig } from "@playwright/test";
const baseURL = process.env.E2E_URL || "http://127.0.0.1:3271";
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL))
  throw Error("Local tests only");
export default defineConfig({
  testDir: "tests/browser",
  workers: 1,
  timeout: 420000,
  expect: { timeout: 90000 },
  reporter: "list",
  use: { baseURL, actionTimeout: 90000, navigationTimeout: 120000 },
  webServer: process.env.E2E_URL
    ? undefined
    : {
        command: "node scripts/local.mjs --e2e",
        url: baseURL,
        timeout: 420000,
      },
});
