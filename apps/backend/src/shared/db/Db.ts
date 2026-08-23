import { SQL } from "bun";
import { type BunSQLDatabase, drizzle } from "drizzle-orm/bun-sql";
import { Config, Context, Data, Effect, Layer, Redacted } from "effect";

export class DbError extends Data.TaggedError("DbError")<{ cause: unknown }> {}

export type DrizzleClient = BunSQLDatabase;

export class Db extends Context.Service<
  Db,
  {
    readonly use: <A>(f: (client: DrizzleClient) => Promise<A>) => Effect.Effect<A, DbError>;
  }
>()("app/Db") {}

export const DbLive = Layer.effect(
  Db,
  Effect.gen(function* () {
    const url = yield* Config.redacted("DATABASE_URL");

    const sql = yield* Effect.acquireRelease(
      Effect.sync(() => new SQL({ url: Redacted.value(url), max: 5 })),
      (pool) => Effect.promise(() => pool.close()),
    );

    const client = drizzle(sql);

    return {
      use: (f) =>
        Effect.tryPromise({
          try: () => f(client),
          catch: (cause) => new DbError({ cause }),
        }),
    };
  }),
);
