import { SQL } from "bun";
import { sql } from "drizzle-orm";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { pushSchema } from "drizzle-kit/api";
import { Effect } from "effect";
import { beforeEach } from "vitest";
import * as tenantsSchema from "../modules/tenants/models/schema.ts";
import * as usersSchema from "../modules/users/models/schema.ts";
import { Db, DbLive } from "../shared/db/Db.ts";
import { fixtures } from "./fixtures.ts";

// Every vitest worker gets its own database (saas_starter_test_<pool id>), so test
// files can run in parallel without trampling each other's data. The bootstrap runs
// when a test file imports this module — files without database tests never pay for it.
const poolId = Bun.env.VITEST_POOL_ID ?? "0";
const baseUrl = new URL(Bun.env.DATABASE_URL ?? "postgres://localhost:5432/saas_starter_dev");
const testDbName = `saas_starter_test_${poolId}`;

const admin = new SQL({ url: baseUrl.href, max: 1 });
const existing = await admin`SELECT 1 FROM pg_database WHERE datname = ${testDbName}`;

if (existing.length === 0) {
  await admin.unsafe(`CREATE DATABASE "${testDbName}"`);
}

await admin.close();

const testUrl = new URL(baseUrl.href);
testUrl.pathname = `/${testDbName}`;

// DbLive reads DATABASE_URL through Config, so every layer built by the tests
// in this worker now points at the worker's database
Bun.env.DATABASE_URL = testUrl.href;

// pushSchema only works with the node-postgres driver, which is already a dev
// dependency for drizzle-kit itself. The schema is recreated from scratch:
// pushing onto an empty schema never triggers drizzle-kit's interactive prompts.
const migrator = drizzleNodePg(testUrl.href);

await migrator.execute(sql`DROP SCHEMA IF EXISTS public CASCADE`);
await migrator.execute(sql`CREATE SCHEMA public`);

const { apply } = await pushSchema({ ...usersSchema, ...tenantsSchema }, migrator);

await apply();
await migrator.$client.end();

export const resetDatabase = Effect.gen(function* () {
  const db = yield* Db;

  yield* db
    .use((client) =>
      client.execute(sql`TRUNCATE TABLE memberships, tenants, users RESTART IDENTITY CASCADE`),
    )
    .pipe(Effect.asVoid);

  yield* db
    .use((client) =>
      client
        .insert(usersSchema.users)
        .overridingSystemValue()
        .values(Object.values(fixtures.users)),
    )
    .pipe(Effect.asVoid);
  yield* db
    .use((client) =>
      client
        .insert(tenantsSchema.tenants)
        .overridingSystemValue()
        .values(Object.values(fixtures.tenants)),
    )
    .pipe(Effect.asVoid);
  yield* db
    .use((client) =>
      client
        .insert(tenantsSchema.memberships)
        .overridingSystemValue()
        .values(Object.values(fixtures.memberships)),
    )
    .pipe(Effect.asVoid);
});

// Rails-style fixtures: call once per test file that touches the database —
// truncates the worker database and inserts the fixture set before every test
export const useDatabase = () => {
  beforeEach(() => Effect.runPromise(resetDatabase.pipe(Effect.provide(DbLive))));
};
