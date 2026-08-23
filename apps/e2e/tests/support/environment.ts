import { fileURLToPath } from "node:url";

/**
 * Where the harness runs. Ports differ from the development ones on purpose:
 * an e2e run and a `bun run dev` can be up at the same time.
 */
export const webPort = Number(process.env.E2E_WEB_PORT ?? 3100);
export const apiPort = Number(process.env.E2E_API_PORT ?? 3101);

/**
 * A database of its own, wiped between tests. Never point this at the
 * development database — the harness truncates it before every test.
 */
export const databaseUrl =
  process.env.E2E_DATABASE_URL ?? "postgres://localhost:5432/saas_starter_e2e";

export const backendDir = fileURLToPath(new URL("../../../backend/", import.meta.url));
export const webDir = fileURLToPath(new URL("../../../web/", import.meta.url));
