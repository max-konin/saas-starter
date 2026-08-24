import { eq, sql } from "drizzle-orm";
import { Duration, Effect } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import type { JobRow, NewJob } from "./Job.ts";
import { jobs } from "./schema.ts";

/**
 * Adds a job to the queue.
 *
 * Callers run this inside their own transaction, together with whatever the job
 * is about — that pairing is the whole point. The entity and the job to process
 * it commit together, so there is no window in which one exists without the
 * other, and no message broker to keep in step with the database.
 */
export const enqueueJob = (input: NewJob) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const rows = yield* db.use((client) => client.insert(jobs).values(input).returning());

    const row: JobRow | undefined = rows[0];

    if (row === undefined) {
      return yield* Effect.die("insert returned no rows");
    }

    return row;
  });

export const completeJob = (jobId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) =>
      client
        .update(jobs)
        .set({ status: "succeeded", lockedAt: null, lastError: null })
        .where(eq(jobs.id, jobId)),
    );
  }).pipe(Effect.asVoid);

/**
 * Ends the job without another attempt. For failures that repetition cannot
 * fix — an undecodable payload, a job type nobody handles.
 */
export const failJob = (jobId: number, error: string) =>
  Effect.gen(function* () {
    const db = yield* Db;

    return yield* db.use((client) =>
      client
        .update(jobs)
        .set({ status: "failed", lockedAt: null, lastError: error })
        .where(eq(jobs.id, jobId)),
    );
  }).pipe(Effect.asVoid);

export interface RetryDecision {
  readonly retried: boolean;
  /** How long the queue will leave the job alone before trying again. */
  readonly delay: Duration.Duration;
}

/**
 * Decides what a failed attempt means: another try, or the end of this job.
 *
 * The backoff is exponential in the attempt already made, so the queue does not
 * spend its capacity hammering something that is down — an unreachable service
 * is retried in five seconds, then ten, then twenty.
 */
export const retryOrFailJob = (
  job: JobRow,
  options: { readonly error: string; readonly backoffBase: Duration.Input },
) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const retried = job.attempts < job.maxAttempts;
    const delay = Duration.times(
      Duration.fromInputUnsafe(options.backoffBase),
      2 ** Math.max(0, job.attempts - 1),
    );
    // when the next attempt may start is the database's decision, like every
    // other moment in the queue — see `claimNextJob`
    const runAt = sql`now() + (${Duration.toMillis(delay) / 1000} * interval '1 second')`;

    yield* db
      .use((client) =>
        client
          .update(jobs)
          .set(
            retried
              ? { status: "queued", lockedAt: null, lastError: options.error, runAt }
              : { status: "failed", lockedAt: null, lastError: options.error },
          )
          .where(eq(jobs.id, job.id)),
      )
      .pipe(Effect.asVoid);

    return { retried, delay } satisfies RetryDecision;
  });
