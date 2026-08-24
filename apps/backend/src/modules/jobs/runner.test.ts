import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { DbLive } from "../../shared/db/Db.ts";
import { useDatabase } from "../../test/db.ts";
import { JobPermanentFailure, JobRetryableFailure } from "./errors.ts";
import type { JobRow } from "./models/Job.ts";
import { enqueueJob } from "./models/mutations.ts";
import { findJob } from "./models/queries.ts";
import { defaultRunnerOptions, runOnce, type JobHandlers } from "./runner.ts";

useDatabase();

const succeeding = (seen: Array<JobRow>): JobHandlers => ({
  "test.job": {
    run: (job) =>
      Effect.sync(() => {
        seen.push(job);
      }),
  },
});

const failingWith = (
  error: JobPermanentFailure | JobRetryableFailure,
  giveUps: Array<string> = [],
): JobHandlers => ({
  "test.job": {
    run: () => Effect.fail(error),
    onGiveUp: (_job, reason) =>
      Effect.sync(() => {
        giveUps.push(reason);
      }),
  },
});

describe("job runner", () => {
  it.effect("reports an empty queue without doing anything", () =>
    Effect.gen(function* () {
      const worked = yield* runOnce(succeeding([]), defaultRunnerOptions);

      assert.isFalse(worked);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("runs the handler for the job's type and marks it succeeded", () =>
    Effect.gen(function* () {
      const queued = yield* enqueueJob({ type: "test.job", payload: { n: 1 } });
      const seen: Array<JobRow> = [];

      const worked = yield* runOnce(succeeding(seen), defaultRunnerOptions);

      const settled = Option.getOrThrow(yield* findJob(queued.id));

      assert.isTrue(worked);
      assert.strictEqual(settled.status, "succeeded");
      assert.deepStrictEqual(seen[0]?.payload, { n: 1 });
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("fails a job whose type nobody handles, without retrying it", () =>
    Effect.gen(function* () {
      const queued = yield* enqueueJob({ type: "nobody.handles.this", payload: {} });

      yield* runOnce(succeeding([]), defaultRunnerOptions);

      const settled = Option.getOrThrow(yield* findJob(queued.id));

      assert.strictEqual(settled.status, "failed");
      assert.include(settled.lastError ?? "", "no handler registered");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a permanent failure ends the job on the first attempt", () =>
    Effect.gen(function* () {
      const queued = yield* enqueueJob({ type: "test.job", payload: {} });
      const giveUps: Array<string> = [];

      yield* runOnce(
        failingWith(new JobPermanentFailure({ reason: "payload does not decode" }), giveUps),
        defaultRunnerOptions,
      );

      const settled = Option.getOrThrow(yield* findJob(queued.id));

      assert.strictEqual(settled.status, "failed");
      assert.strictEqual(settled.attempts, 1);
      assert.strictEqual(settled.lastError, "payload does not decode");
      // the feature gets told, so whoever is waiting on it is not left hanging
      assert.deepStrictEqual(giveUps, ["payload does not decode"]);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a retryable failure queues the job again for later", () =>
    Effect.gen(function* () {
      const queued = yield* enqueueJob({ type: "test.job", payload: {} });
      const giveUps: Array<string> = [];

      yield* runOnce(
        failingWith(new JobRetryableFailure({ reason: "database was unreachable" }), giveUps),
        defaultRunnerOptions,
      );

      const settled = Option.getOrThrow(yield* findJob(queued.id));

      assert.strictEqual(settled.status, "queued");
      assert.strictEqual(settled.attempts, 1);
      // backed off rather than picked straight up again
      assert.isFalse(yield* runOnce(succeeding([]), defaultRunnerOptions));
      assert.lengthOf(giveUps, 0);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a retryable failure on the last attempt gives up", () =>
    Effect.gen(function* () {
      const queued = yield* enqueueJob({ type: "test.job", payload: {}, maxAttempts: 1 });
      const giveUps: Array<string> = [];

      yield* runOnce(
        failingWith(new JobRetryableFailure({ reason: "still unreachable" }), giveUps),
        defaultRunnerOptions,
      );

      const settled = Option.getOrThrow(yield* findJob(queued.id));

      assert.strictEqual(settled.status, "failed");
      assert.deepStrictEqual(giveUps, ["still unreachable"]);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a defect is treated as retryable rather than losing the job", () =>
    Effect.gen(function* () {
      const queued = yield* enqueueJob({ type: "test.job", payload: {} });

      const handlers: JobHandlers = {
        "test.job": { run: () => Effect.die("a bug nobody predicted") },
      };

      const worked = yield* runOnce(handlers, defaultRunnerOptions);

      const settled = Option.getOrThrow(yield* findJob(queued.id));

      assert.isTrue(worked);
      assert.strictEqual(settled.status, "queued");
      assert.include(settled.lastError ?? "", "unexpected failure");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("takes one job per call, so a run drains the queue in order", () =>
    Effect.gen(function* () {
      yield* enqueueJob({ type: "test.job", payload: { n: 1 } });
      yield* enqueueJob({ type: "test.job", payload: { n: 2 } });

      const seen: Array<JobRow> = [];
      const handlers = succeeding(seen);

      yield* runOnce(handlers, defaultRunnerOptions);
      yield* runOnce(handlers, defaultRunnerOptions);

      const empty = yield* runOnce(handlers, defaultRunnerOptions);

      assert.deepStrictEqual(
        seen.map((job) => job.payload),
        [{ n: 1 }, { n: 2 }],
      );
      assert.isFalse(empty);
    }).pipe(Effect.provide(DbLive)),
  );
});
