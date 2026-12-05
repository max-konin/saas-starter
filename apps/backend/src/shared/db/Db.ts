import { SQL } from "bun";
import type { BunSQLQueryResultHKT } from "drizzle-orm/bun-sql";
import { drizzle } from "drizzle-orm/bun-sql";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { Config, Context, Data, Effect, Exit, Layer, Redacted } from "effect";
import { queryLogger, tracedQuery, type QueryLogOptions } from "./query-log.ts";

export class DbError extends Data.TaggedError("DbError")<{ cause: unknown }> {}

/**
 * The root client and a transaction handle share this type, so model code runs
 * unchanged inside `withTransaction` — it asks for `Db` and receives whichever
 * one the caller is composing under.
 */
export type DrizzleClient = PgDatabase<BunSQLQueryResultHKT>;

interface DbShape {
  readonly use: <A>(f: (client: DrizzleClient) => Promise<A>) => Effect.Effect<A, DbError>;
  /**
   * Runs the effect with `Db` bound to a database transaction: every model
   * query and mutation it composes commits together or not at all. A failure —
   * typed or defect — rolls the transaction back and then surfaces unchanged.
   */
  readonly withTransaction: <A, E, R>(
    effect: Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E | DbError, R>;
}

export class Db extends Context.Service<Db, DbShape>()("app/Db") {}

/**
 * Digs the Postgres error code out of a driver failure. Drizzle wraps the
 * driver's error (`DrizzleQueryError` → `PostgresError`), and Bun reports the
 * code as `errno` where node-postgres uses `code` — so walk the cause chain and
 * accept either. Postgres codes are exactly five characters, which is what
 * keeps Bun's own `code` ("ERR_POSTGRES_SERVER_ERROR") from matching.
 */
const pgErrorCode = (cause: unknown, depth = 0): string | undefined => {
  if (typeof cause !== "object" || cause === null || depth > 4) {
    return undefined;
  }

  const candidate = cause as {
    readonly errno?: unknown;
    readonly code?: unknown;
    readonly cause?: unknown;
  };

  for (const value of [candidate.errno, candidate.code]) {
    if (typeof value === "string" && value.length === 5) {
      return value;
    }
  }

  return pgErrorCode(candidate.cause, depth + 1);
};

export const isUniqueViolation = (error: DbError): boolean => pgErrorCode(error.cause) === "23505";

export const isForeignKeyViolation = (error: DbError): boolean =>
  pgErrorCode(error.cause) === "23503";

/** Thrown inside a drizzle transaction callback to force a rollback. */
const rollback = Symbol("rollback");

const makeDb = (client: DrizzleClient, options: QueryLogOptions): DbShape => ({
  use: (f) =>
    tracedQuery(
      () => f(client),
      (cause) => new DbError({ cause }),
      options,
    ),

  withTransaction: <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.gen(function* () {
      const context = yield* Effect.context<R>();
      const run = Effect.runPromiseExitWith(context);

      const exit = yield* Effect.promise((): Promise<Exit.Exit<A, E | DbError>> => {
        let inner: Exit.Exit<A, E> | undefined;

        return client
          .transaction((tx) =>
            run(Effect.provideService(effect, Db, makeDb(tx, options))).then((result) => {
              inner = result;

              if (Exit.isFailure(result)) {
                throw rollback;
              }
            }),
          )
          .then(
            // resolved ⇒ the callback ran to completion, so `inner` is set
            () => inner ?? Exit.fail(new DbError({ cause: "transaction returned no result" })),
            // our own rollback marker carries the typed failure; anything else
            // is the driver failing (connection, commit) and stays a DbError
            (cause: unknown) =>
              cause === rollback && inner ? inner : Exit.fail(new DbError({ cause })),
          );
      });

      if (Exit.isSuccess(exit)) {
        return exit.value;
      }

      return yield* Effect.failCause(exit.cause);
    }).pipe(Effect.withSpan("db.transaction")),
});

export const DbLive = Layer.effect(
  Db,
  Effect.gen(function* () {
    const url = yield* Config.Redacted("DATABASE_URL");
    const logParams = yield* Config.Boolean("LOG_SQL_PARAMS").pipe(Config.withDefault(false));

    const sql = yield* Effect.acquireRelease(
      Effect.sync(() => new SQL({ url: Redacted.value(url), max: 5 })),
      (pool) => Effect.promise(() => pool.close()),
    );

    // drizzle hands every statement to the logger; where it ends up is decided
    // in `query-log.ts`, inside the fiber that issued it
    return makeDb(drizzle(sql, { logger: queryLogger }), { logParams });
  }),
);
