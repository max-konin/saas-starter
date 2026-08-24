import { assert, describe, it } from "@effect/vitest";
import { Duration, Effect, Option } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { completeJob, enqueueJob, failJob, retryOrFailJob } from "./mutations.ts";
import { claimNextJob, findJob } from "./queries.ts";

const lease = "5 minutes";
const backoffBase = "5 seconds";

useDatabase();

/** A job queued and immediately claimed — the state a worker holds one of. */
const claimOne = Effect.gen(function* () {
  yield* enqueueJob({ type: "test.job", payload: {} });

  return Option.getOrThrow(yield* claimNextJob(lease));
});

describe("job mutations", () => {
  it.effect("completeJob settles the job and releases the lock", () =>
    Effect.gen(function* () {
      const job = yield* claimOne;

      yield* completeJob(job.id);

      const settled = Option.getOrThrow(yield* findJob(job.id));

      assert.strictEqual(settled.status, "succeeded");
      assert.isNull(settled.lockedAt);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("failJob ends the job without another attempt", () =>
    Effect.gen(function* () {
      const job = yield* claimOne;

      yield* failJob(job.id, "nobody can run this");

      const settled = Option.getOrThrow(yield* findJob(job.id));

      assert.strictEqual(settled.status, "failed");
      assert.strictEqual(settled.lastError, "nobody can run this");
      assert.isNull(settled.lockedAt);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("retryOrFailJob queues the job again while attempts remain", () =>
    Effect.gen(function* () {
      const job = yield* claimOne;

      const decision = yield* retryOrFailJob(job, { error: "timed out", backoffBase });

      const retried = Option.getOrThrow(yield* findJob(job.id));

      assert.isTrue(decision.retried);
      assert.strictEqual(retried.status, "queued");
      assert.strictEqual(retried.lastError, "timed out");
      assert.isNull(retried.lockedAt);
      // held back rather than immediately reclaimable
      assert.isTrue(Option.isNone(yield* claimNextJob(lease)));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("each further attempt waits twice as long", () =>
    Effect.gen(function* () {
      const job = yield* claimOne;
      const patient = { ...job, maxAttempts: 10 };

      const first = yield* retryOrFailJob({ ...patient, attempts: 1 }, { error: "x", backoffBase });
      const second = yield* retryOrFailJob(
        { ...patient, attempts: 2 },
        { error: "x", backoffBase },
      );
      const third = yield* retryOrFailJob({ ...patient, attempts: 3 }, { error: "x", backoffBase });

      assert.deepStrictEqual(
        [first, second, third].map((decision) => Duration.toSeconds(decision.delay)),
        [5, 10, 20],
      );
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("retryOrFailJob gives up once the attempts are used", () =>
    Effect.gen(function* () {
      const job = yield* claimOne;

      const decision = yield* retryOrFailJob(
        { ...job, attempts: job.maxAttempts },
        { error: "still broken", backoffBase },
      );

      const settled = Option.getOrThrow(yield* findJob(job.id));

      assert.isFalse(decision.retried);
      assert.strictEqual(settled.status, "failed");
      assert.strictEqual(settled.lastError, "still broken");
    }).pipe(Effect.provide(DbLive)),
  );
});
