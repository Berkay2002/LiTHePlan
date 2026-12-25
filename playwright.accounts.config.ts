import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
import { SERVICE_KEY, STANDIN } from "./tests/helpers/standin-address";

const PORT = Number(process.env.PORT ?? 3174);

// The same site built with accounts on, against the stand-in for Supabase on this computer. Never a real project.
export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: "**/accounts.spec.ts",
  webServer: [
    {
      command: `node tests/helpers/supabase-standin.ts ${new URL(STANDIN).port}`,
      // Playwright only needs an answer, and this address always gives one.
      url: `${STANDIN}/__state`,
    },
    {
      command: `bun run build && bun run start -p ${PORT}`,
      env: {
        NEXT_PUBLIC_ACCOUNTS_ENABLED: "true",
        NEXT_PUBLIC_ACCOUNT_MAIL: "true",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "standin-public-key",
        NEXT_PUBLIC_SUPABASE_URL: STANDIN,
        SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
      },
      // The guest journeys use the same port with another build, so never take over a server that is already there.
      reuseExistingServer: false,
      timeout: 240_000,
      url: `http://localhost:${PORT}`,
    },
  ],
});
