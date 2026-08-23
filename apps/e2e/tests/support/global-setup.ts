import { resetDatabase } from "./database.ts";

/**
 * Runs once, before the servers are started: the API boots against a database
 * that already has the current schema and the fixtures in it.
 */
export default async function globalSetup() {
  await resetDatabase();
}
