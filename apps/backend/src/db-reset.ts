import { BunRuntime } from "@effect/platform-bun";
import { Config, Console, Effect, Redacted } from "effect";
import { DbLive } from "./shared/db/Db.ts";
import { prepareDatabase } from "./shared/db/prepare.ts";
import { seedDatabase } from "./shared/db/seed.ts";

/**
 * Creates the database in DATABASE_URL if it is missing, recreates its schema
 * and loads the fixtures. This is how the e2e harness gets a database it can
 * rely on without a migration history.
 */
const program = Effect.gen(function* () {
  const environment = yield* Config.String("NODE_ENV").pipe(Config.withDefault("development"));

  if (environment === "production") {
    return yield* Effect.die("db:reset drops the schema and will not run with NODE_ENV=production");
  }

  const url = yield* Config.Redacted("DATABASE_URL");

  yield* Console.log("Resetting: recreating the schema…");
  yield* prepareDatabase(Redacted.value(url));
  yield* seedDatabase;
  yield* Console.log("Reset: schema recreated and fixtures loaded.");
});

BunRuntime.runMain(program.pipe(Effect.provide(DbLive)));
