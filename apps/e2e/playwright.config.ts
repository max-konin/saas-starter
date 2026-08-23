import { defineConfig, devices } from "@playwright/test";
import { apiPort, backendDir, databaseUrl, webDir, webPort } from "./tests/support/environment.ts";

/**
 * The end-to-end suite drives the real stack: the console, the API and Postgres.
 * It belongs to neither app, which is why it is a package of its own.
 *
 * Both servers are started here, on ports of their own and against a database
 * of their own, so a `bun run dev` already running on 3000/3001 is never
 * disturbed and never disturbs a run. `reuseExistingServer` stays off for the
 * same reason: a leftover server from an earlier run may point at a different
 * database, and failures from that look like data bugs.
 *
 * The database is reset in the API server's own command — chained before the
 * server, because Playwright starts `webServer` entries before `globalSetup`
 * runs, and the API must boot against a database that already has the schema.
 */
export default defineConfig({
  testDir: "./tests",
  // One database, reseeded between tests.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "list" : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${webPort}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
  webServer: [
    {
      command: "bun run db:reset && bun src/index.ts",
      cwd: backendDir,
      port: apiPort,
      timeout: 120_000,
      env: { DATABASE_URL: databaseUrl, PORT: String(apiPort) },
      reuseExistingServer: false,
      stdout: "pipe",
    },
    {
      command: `bunx vite dev --port ${webPort} --strictPort`,
      cwd: webDir,
      port: webPort,
      timeout: 120_000,
      env: { API_URL: `http://localhost:${apiPort}` },
      reuseExistingServer: false,
      stdout: "pipe",
    },
  ],
});
