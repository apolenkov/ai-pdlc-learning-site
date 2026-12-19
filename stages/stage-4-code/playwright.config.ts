import { defineConfig, devices } from "@playwright/test";

// One smoke test of the built page (vite build, then vite preview) in the Chrome installed on the
// machine, so no browser download is needed. Without Chrome, run `npx playwright install chrome`
// once. Not part of the main check: the pre-push hook stays browser-free, CI runs it as a separate job.
const url = "http://127.0.0.1:4174/";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: url },
  projects: [{ name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } }],
  webServer: { command: "npm run build && npm run preview", url, reuseExistingServer: false },
});
