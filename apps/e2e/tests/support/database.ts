import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { backendDir, databaseUrl } from "./environment.ts";

const run = promisify(execFile);

const runBackendScript = (script: string) =>
  run("bun", ["run", script], {
    cwd: backendDir,
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });

/**
 * The fixture set, reloaded. The API owns its schema and its fixtures, so the
 * harness calls the same scripts a developer would rather than keeping a second
 * definition of the seed data here.
 */
export const seedDatabase = () => runBackendScript("db:seed");

/** Creates the e2e database if it is missing and recreates its schema. */
export const resetDatabase = () => runBackendScript("db:reset");
