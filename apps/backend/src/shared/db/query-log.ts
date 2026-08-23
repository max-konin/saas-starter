import type { Logger as DrizzleLogger } from "drizzle-orm";
import { AsyncLocalStorage } from "node:async_hooks";
import { Effect } from "effect";

interface Statement {
  readonly sql: string;
  readonly params: readonly unknown[];
}

/**
 * Drizzle reports a statement synchronously, from outside any fiber, so it
 * cannot log into Effect directly — a line written there would carry neither a
 * trace id nor the request's annotations. Instead the statement is parked in
 * the async-local slot opened around the call, and reported afterwards from
 * inside the fiber, where the log line inherits the span it belongs to.
 */
const openSlot = new AsyncLocalStorage<Statement[]>();

export const queryLogger: DrizzleLogger = {
  logQuery: (sql, params) => {
    openSlot.getStore()?.push({ sql, params });
  },
};

export interface QueryLogOptions {
  /**
   * Parameters carry whatever the row carries — emails, names, invitation
   * tokens. They stay off until a person turns them on to debug something.
   */
  readonly logParams: boolean;
}

/**
 * Runs one database call as a span of its own and reports the statements it
 * issued.
 *
 * The span is what makes a slow request legible: the use-case span shows the
 * total and the `db.query` spans underneath show which statement spent it. The
 * SQL text goes out at Debug, so production keeps the timings without the
 * statements.
 */
export const tracedQuery = <A, E>(
  run: () => Promise<A>,
  onFailure: (cause: unknown) => E,
  options: QueryLogOptions,
): Effect.Effect<A, E> =>
  Effect.suspend(() => {
    const statements: Statement[] = [];

    return Effect.tryPromise({
      // `.then` has to be attached *inside* the slot: drizzle defers execution
      // until the query promise is subscribed to, so handing the promise back
      // unsubscribed would run the statement — and call the logger — after the
      // slot had closed. It is not a no-op; do not simplify it away.
      try: () => openSlot.run(statements, () => run().then((value) => value)),
      catch: onFailure,
    }).pipe(
      // on failure too: the statement that failed is the one worth seeing
      Effect.onExit(() => report(statements, options)),
      Effect.withSpan("db.query"),
    );
  });

const report = (statements: readonly Statement[], options: QueryLogOptions) =>
  Effect.gen(function* () {
    if (statements.length === 0) {
      return;
    }

    yield* Effect.annotateCurrentSpan({
      "db.system": "postgresql",
      "db.statement": statements.map((statement) => statement.sql).join("; "),
      "db.statement.count": statements.length,
    });

    for (const statement of statements) {
      yield* Effect.logDebug("sql", {
        sql: statement.sql,
        ...(options.logParams ? { params: statement.params } : {}),
      });
    }
  });
