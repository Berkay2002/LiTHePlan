import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT ?? 3174);
const isCI = Boolean(process.env.CI);

export default defineConfig({
  forbidOnly: isCI,
  fullyParallel: true,
  projects: [
    {
      name: "computer",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { height: 900, width: 1440 },
      },
    },
    // Safari's engine: what most students' phones run
    { name: "phone", use: { ...devices["iPhone 14"] } },
  ],
  reporter: isCI ? [["github"], ["list"]] : "list",
  retries: isCI ? 1 : 0,
  testDir: "./tests",
  // Those need a site with accounts: playwright.accounts.config.ts
  testIgnore: "**/accounts.spec.ts",
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `bun run build && bun run start -p ${PORT}`,
    // A visitor's site without a database: no settings, so accounts are off.
    env: { NEXT_PUBLIC_ACCOUNTS_ENABLED: "false" },
    reuseExistingServer: !isCI,
    timeout: 240_000,
    url: `http://localhost:${PORT}`,
  },
  workers: isCI ? 2 : 3,
});
