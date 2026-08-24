import { SQL } from "bun";
import { pushSchema } from "drizzle-kit/api";
import { sql } from "drizzle-orm";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { Effect } from "effect";
import * as contactsSchema from "../../modules/contacts/models/schema.ts";
import * as jobsSchema from "../../modules/jobs/models/schema.ts";
import * as tenantsSchema from "../../modules/tenants/models/schema.ts";
import * as usersSchema from "../../modules/users/models/schema.ts";

/**
 * Brings an empty or stale database up to the current models: creates it if it
 * does not exist, then recreates its schema from the drizzle definitions.
 *
 * Destructive by design, and only ever pointed at a test or e2e database. The
 * schema is dropped rather than diffed because pushing onto an empty schema is
 * what keeps drizzle-kit from asking interactive questions.
 */
export const prepareDatabase = (url: string) =>
  Effect.gen(function* () {
    const target = new URL(url);
    const databaseName = target.pathname.replace(/^\//, "");

    const adminUrl = new URL(url);
    adminUrl.pathname = "/postgres";

    const admin = yield* Effect.acquireRelease(
      Effect.sync(() => new SQL({ url: adminUrl.href, max: 1 })),
      (connection) => Effect.promise(() => connection.close()),
    );

    const existing = yield* Effect.promise(
      () => admin`SELECT 1 FROM pg_database WHERE datname = ${databaseName}`,
    );

    if (existing.length === 0) {
      yield* Effect.promise(() => admin.unsafe(`CREATE DATABASE "${databaseName}"`));
    }

    // pushSchema only works with the node-postgres driver, which is already a
    // dev dependency for drizzle-kit itself.
    const migrator = yield* Effect.acquireRelease(
      Effect.sync(() => drizzleNodePg(target.href)),
      (connection) => Effect.promise(() => connection.$client.end()),
    );

    yield* Effect.promise(() => migrator.execute(sql`DROP SCHEMA IF EXISTS public CASCADE`));
    yield* Effect.promise(() => migrator.execute(sql`CREATE SCHEMA public`));

    const { apply } = yield* Effect.promise(() =>
      pushSchema({ ...usersSchema, ...tenantsSchema, ...contactsSchema, ...jobsSchema }, migrator),
    );

    yield* Effect.promise(() => apply());
  }).pipe(Effect.scoped);
