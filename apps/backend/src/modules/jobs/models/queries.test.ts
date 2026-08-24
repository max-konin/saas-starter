import { assert, describe, it } from "@effect/vitest";
import { eq, sql } from "drizzle-orm";
import { Effect, Option } from "effect";
import { Db, DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { jobs } from "./schema.ts";
import { enqueueJob } from "./mutations.ts";
import { claimNextJob, findJob } from "./queries.ts";

const lease = "5 minutes";

/**
 * Queues a job at an instant relative to the database's own clock, which is the
 * only clock the queue reads. A minute of margin keeps "due" and "not due"
 * unambiguous without the test having to wait for anything.
 */
const enqueueAt = (offset: string, payload: unknown = {}) =>
  Effect.gen(function* () {
    const job = yield* enqueueJob({ type: "test.job", payload });
    const db = yield* Db;

    yield* db
      .use((client) =>
        client
          .update(jobs)
          .set({ runAt: sql`now() + interval '${sql.raw(offset)}'` })
          .where(eq(jobs.id, job.id)),
      )
      .pipe(Effect.asVoid);

    return job;
  });

useDatabase();

describe("job queue claims", () => {
  it.effect("returns none when the queue is empty", () =>
    Effect.gen(function* () {
      const claimed = yield* claimNextJob(lease);

      assert.isTrue(Option.isNone(claimed));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("claims a due job, marking it running and counting the attempt", () =>
    Effect.gen(function* () {
      const queued = yield* enqueueAt("-1 minute", { hello: "world" });

      const job = Option.getOrThrow(yield* claimNextJob(lease));

      assert.strictEqual(job.id, queued.id);
      assert.strictEqual(job.status, "running");
      assert.strictEqual(job.attempts, 1);
      assert.deepStrictEqual(job.payload, { hello: "world" });
      assert.isNotNull(job.lockedAt);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("leaves a job whose run_at is still in the future", () =>
    Effect.gen(function* () {
      yield* enqueueAt("1 hour");

      const claimed = yield* claimNextJob(lease);

      assert.isTrue(Option.isNone(claimed));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("takes the oldest due job first", () =>
    Effect.gen(function* () {
      const older = yield* enqueueAt("-10 minutes", { order: 1 });
      yield* enqueueAt("-1 minute", { order: 2 });

      const claimed = yield* claimNextJob(lease);

      assert.strictEqual(Option.getOrThrow(claimed).id, older.id);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("does not claim a job that is already running", () =>
    Effect.gen(function* () {
      yield* enqueueAt("-1 minute");

      const first = yield* claimNextJob(lease);
      const second = yield* claimNextJob(lease);

      assert.isTrue(Option.isSome(first));
      assert.isTrue(Option.isNone(second));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("reclaims a running job whose lease has expired", () =>
    Effect.gen(function* () {
      yield* enqueueAt("-1 minute");

      const first = yield* claimNextJob(lease);

      // the worker that claimed it never came back: with a lease of nothing,
      // the claim it left behind is already expired
      const second = yield* claimNextJob("0 millis");

      assert.strictEqual(Option.getOrThrow(second).id, Option.getOrThrow(first).id);
      // the reclaim counts as another attempt, so a job that kills its worker
      // every time still runs out of attempts
      assert.strictEqual(Option.getOrThrow(second).attempts, 2);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("two concurrent workers never claim the same job", () =>
    Effect.gen(function* () {
      const first = yield* enqueueAt("-1 minute", { order: 1 });
      const second = yield* enqueueAt("-1 minute", { order: 2 });

      const [left, right] = yield* Effect.all([claimNextJob(lease), claimNextJob(lease)], {
        concurrency: 2,
      });

      const claimedIds = [left, right].map(Option.getOrThrow).map((job) => job.id);

      assert.sameMembers(claimedIds, [first.id, second.id]);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("with one job, only one of two concurrent workers gets it", () =>
    Effect.gen(function* () {
      const only = yield* enqueueAt("-1 minute");

      const claims = yield* Effect.all([claimNextJob(lease), claimNextJob(lease)], {
        concurrency: 2,
      });

      const claimed = claims.filter(Option.isSome).map((job) => job.value.id);

      assert.deepStrictEqual(claimed, [only.id]);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a job queued with the column default is due immediately", () =>
    Effect.gen(function* () {
      yield* enqueueJob({ type: "test.job", payload: {} });

      const claimed = yield* claimNextJob(lease);

      assert.isTrue(Option.isSome(claimed));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("findJob reads a job back by id", () =>
    Effect.gen(function* () {
      const queued = yield* enqueueAt("-1 minute");

      const found = yield* findJob(queued.id);
      const missing = yield* findJob(queued.id + 1_000);

      assert.strictEqual(Option.getOrThrow(found).type, "test.job");
      assert.isTrue(Option.isNone(missing));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("the claim reads the database's clock, not the caller's", () =>
    Effect.gen(function* () {
      const db = yield* Db;

      // `it.effect` runs on a TestClock parked at the epoch; a queue that asked
      // the process for the time would find nothing due here
      yield* enqueueAt("-1 minute");

      const claimed = yield* claimNextJob(lease);
      const rows = yield* db.use((client) => client.select({ now: sql<Date>`now()` }).from(jobs));

      assert.isTrue(Option.isSome(claimed));
      assert.isAbove(rows[0]?.now.getFullYear() ?? 0, 2000);
    }).pipe(Effect.provide(DbLive)),
  );
});
