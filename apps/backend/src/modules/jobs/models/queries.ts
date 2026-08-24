import { and, asc, eq, lt, lte, or, sql } from "drizzle-orm";
import { Duration, Effect, Option } from "effect";
import { Db } from "../../../shared/db/Db.ts";
import type { JobRow } from "./Job.ts";
import { jobs } from "./schema.ts";

/**
 * Every moment the queue reasons about comes from the database, never from the
 * process asking. Workers and Postgres do not share a clock — nor do two
 * workers with each other — so an app-side "now" compared against a column
 * written by `now()` is a race that shows up as jobs running a moment early or
 * late, and as tests that fail once a week.
 */
const seconds = (input: Duration.Input) =>
  Duration.toMillis(Duration.fromInputUnsafe(input)) / 1000;

/**
 * Takes the next job that is due, and takes it exclusively.
 *
 * `FOR UPDATE SKIP LOCKED` is what makes this safe to run from any number of
 * workers at once: the row is locked for the rest of the transaction, and a
 * second worker arriving mid-claim steps over the locked row instead of
 * blocking on it or — worse — claiming the same job.
 *
 * Select and update are one transaction for the same reason. The status change
 * to `running` is what stops the job being claimed again; a crash before the
 * commit rolls the claim back and leaves the job for somebody else.
 *
 * A `running` job whose `locked_at` has aged past `staleAfter` is claimable
 * again: the row lock only lives as long as the claiming transaction, so a
 * worker killed mid-job leaves its row marked `running` with nobody working on
 * it. The lease is what returns that job to the queue instead of stranding it,
 * and it must therefore outlast the longest a job may legitimately run.
 */
export const claimNextJob = (staleAfter: Duration.Input) =>
  Effect.gen(function* () {
    const db = yield* Db;
    const leaseSeconds = seconds(staleAfter);

    return yield* db.withTransaction(
      Effect.gen(function* () {
        const transacted = yield* Db;

        const due = yield* transacted.use((client) =>
          client
            .select({ id: jobs.id })
            .from(jobs)
            .where(
              or(
                and(eq(jobs.status, "queued"), lte(jobs.runAt, sql`now()`)),
                and(
                  eq(jobs.status, "running"),
                  lt(jobs.lockedAt, sql`now() - (${leaseSeconds} * interval '1 second')`),
                ),
              ),
            )
            .orderBy(asc(jobs.runAt), asc(jobs.id))
            .limit(1)
            .for("update", { skipLocked: true }),
        );

        const next = due[0];

        if (next === undefined) {
          return Option.none<JobRow>();
        }

        // The attempt is counted here rather than on failure: a job that kills
        // its worker every time would otherwise never reach `max_attempts`, and
        // would be retried forever.
        const claimed = yield* transacted.use((client) =>
          client
            .update(jobs)
            .set({ status: "running", lockedAt: sql`now()`, attempts: sql`${jobs.attempts} + 1` })
            .where(eq(jobs.id, next.id))
            .returning(),
        );

        return Option.fromNullishOr(claimed[0]);
      }),
    );
  });

/** Reads a job by id — for tests and for reporting; workers use the claim. */
export const findJob = (jobId: number) =>
  Effect.gen(function* () {
    const db = yield* Db;

    const rows = yield* db.use((client) =>
      client.select().from(jobs).where(eq(jobs.id, jobId)).limit(1),
    );

    return Option.fromNullishOr(rows[0]);
  });
