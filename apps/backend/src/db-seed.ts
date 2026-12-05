import { BunRuntime } from "@effect/platform-bun";
import { Config, Console, Effect } from "effect";
import { DbLive } from "./shared/db/Db.ts";
import { fixtures } from "./shared/db/fixtures.ts";
import { seedDatabase } from "./shared/db/seed.ts";

const counts = {
  users: Object.keys(fixtures.users).length,
  tenants: Object.keys(fixtures.tenants).length,
  memberships: Object.keys(fixtures.memberships).length,
} as const;

const program = Effect.gen(function* () {
  // The seed truncates before it inserts, so refuse to point it at production.
  const environment = yield* Config.String("NODE_ENV").pipe(Config.withDefault("development"));

  if (environment === "production") {
    return yield* Effect.die("db:seed truncates tables and will not run with NODE_ENV=production");
  }

  yield* Console.log("Seeding: truncating memberships, tenants, users…");
  yield* seedDatabase;
  yield* Console.log(
    `Seeded ${counts.users} users, ${counts.tenants} tenants, ${counts.memberships} memberships.`,
  );

  for (const [name, tenant] of Object.entries(fixtures.tenants)) {
    const members = Object.values(fixtures.memberships).filter((m) => m.tenantId === tenant.id);
    const who = members
      .map((m) => {
        const user = Object.values(fixtures.users).find((u) => u.id === m.userId);

        return `${user?.name ?? m.userId} (${m.role}, id ${m.userId})`;
      })
      .join(", ");

    yield* Console.log(`  ${name} — id ${tenant.id} — ${who}`);
  }
});

BunRuntime.runMain(program.pipe(Effect.provide(DbLive)));
