import { defineConfig } from "@playwright/test";

const useStage2TestDatabase = process.env.STAGE2_E2E_USE_TEST_DB === "true";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "npm run dev -- -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: true,
    env: {
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "stage2-browser-test-only",
      STAGE2_FORCE_FIXTURE_MODE: useStage2TestDatabase ? "false" : "true",
      NEXT_PUBLIC_SUPABASE_URL: useStage2TestDatabase
        ? process.env.NEXT_PUBLIC_SUPABASE_URL || ""
        : "",
      SUPABASE_SERVICE_ROLE_KEY: useStage2TestDatabase
        ? process.env.SUPABASE_SERVICE_ROLE_KEY || ""
        : "",
    },
  },
});
