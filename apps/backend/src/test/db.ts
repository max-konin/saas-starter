import { Effect } from "effect";
import { beforeEach } from "vitest";
import { DbLive } from "../shared/db/Db.ts";
import { prepareDatabase } from "../shared/db/prepare.ts";
import { seedDatabase } from "../shared/db/seed.ts";

// Every vitest worker gets its own database (saas_starter_test_<pool id>), so test
// files can run in parallel without trampling each other's data. The bootstrap runs
// when a test file imports this module — files without database tests never pay for it.
const poolId = Bun.env.VITEST_POOL_ID ?? "0";
const testUrl = new URL(Bun.env.DATABASE_URL ?? "postgres://localhost:5432/saas_starter_dev");

testUrl.pathname = `/saas_starter_test_${poolId}`;

// DbLive reads DATABASE_URL through Config, so every layer built by the tests
// in this worker now points at the worker's database
Bun.env.DATABASE_URL = testUrl.href;

await Effect.runPromise(prepareDatabase(testUrl.href));

// Rails-style fixtures: call once per test file that touches the database —
// truncates the worker database and inserts the fixture set before every test
export const useDatabase = () => {
  beforeEach(() => Effect.runPromise(seedDatabase.pipe(Effect.provide(DbLive))));
};
