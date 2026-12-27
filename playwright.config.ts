import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const env = {
  DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgres://slate:slate@localhost:5433/slate_e2e",
  BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-1234",
  BETTER_AUTH_URL: `http://localhost:${PORT}`,
  STORAGE_DIR: "./.data/e2e-files",
  NEXT_TELEMETRY_DISABLED: "1",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    // Clean database, then the built app (run `npm run build` first). Migrations run on start.
    command: `node scripts/reset-db.mjs && sh scripts/prepare-standalone.sh && cd .next/standalone && PORT=${PORT} HOSTNAME=127.0.0.1 node server.js`,
    url: `http://localhost:${PORT}/api/health`,
    env,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
