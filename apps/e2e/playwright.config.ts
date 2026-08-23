import { defineConfig, devices } from "@playwright/test";
import { apiPort, backendDir, databaseUrl, webDir, webPort } from "./tests/support/environment.ts";

/**
 * The end-to-end suite drives the real stack: the console, the API and Postgres.
 * It belongs to neither app, which is why it is a package of its own.
 *
 * Both servers are started here, on ports of their own and against a database
 * of their own, so a `bun run dev` already running on 3000/3001 is never
 * disturbed and never disturbs a run.
 */
export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/support/global-setup.ts",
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
      command: "bun src/index.ts",
      cwd: backendDir,
      port: apiPort,
      env: { DATABASE_URL: databaseUrl, PORT: String(apiPort) },
      reuseExistingServer: !process.env.CI,
      stdout: "pipe",
    },
    {
      command: `bunx vite dev --port ${webPort} --strictPort`,
      cwd: webDir,
      port: webPort,
      env: { API_URL: `http://localhost:${apiPort}` },
      reuseExistingServer: !process.env.CI,
      stdout: "pipe",
    },
  ],
});
