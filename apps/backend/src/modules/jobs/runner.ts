import { Cause, Duration, Effect, Exit, Layer, Option } from "effect";
import { Headers } from "effect/unstable/http";
import * as HttpTraceContext from "effect/unstable/http/HttpTraceContext";
import { Db, type DbError } from "../../shared/db/Db.ts";
import { JobPermanentFailure, JobRetryableFailure } from "./errors.ts";
import type { JobRow } from "./models/Job.ts";
import * as JobMutations from "./models/mutations.ts";
import { claimNextJob } from "./models/queries.ts";

export interface JobHandler {
  readonly run: (job: JobRow) => Effect.Effect<void, JobPermanentFailure | JobRetryableFailure, Db>;
  /**
   * Called when the job is given up on — the last attempt failed, or the
   * failure was permanent. This is where a feature records its own outcome, so
   * a user waiting on an import is told it failed instead of watching it hang.
   */
  readonly onGiveUp?: (job: JobRow, reason: string) => Effect.Effect<void, DbError, Db>;
}

export type JobHandlers = Record<string, JobHandler>;

export interface JobRunnerOptions {
  /** How long to wait before asking for work again, once the queue is empty. */
  readonly pollInterval: Duration.Input;
  /** First retry delay; each further attempt doubles it. */
  readonly backoffBase: Duration.Input;
  /**
   * How long a claim is good for. A `running` job untouched for longer is
   * assumed to belong to a worker that died, and is offered to the queue again.
   * It must exceed the longest a job may legitimately take.
   */
  readonly staleAfter: Duration.Input;
}

export const defaultRunnerOptions = {
  pollInterval: "500 millis",
  backoffBase: "5 seconds",
  staleAfter: "5 minutes",
} as const satisfies JobRunnerOptions;

/** The trace the enqueueing request belonged to, if it was traced at all. */
const parentSpan = (job: JobRow) =>
  job.traceparent === null
    ? Option.none()
    : HttpTraceContext.fromHeaders(Headers.fromRecordUnsafe({ traceparent: job.traceparent }));

const describeCause = (cause: Cause.Cause<unknown>): string => {
  const failure = cause.reasons.find(Cause.isFailReason);

  if (failure?.error instanceof JobPermanentFailure) {
    return failure.error.reason;
  }

  if (failure?.error instanceof JobRetryableFailure) {
    return failure.error.reason;
  }

  // a defect: keep the message, drop the stack — this string is stored
  return `unexpected failure: ${Cause.pretty(cause).split("\n")[0] ?? "unknown"}`;
};

const isPermanent = (cause: Cause.Cause<unknown>): boolean =>
  cause.reasons.some(
    (reason) => Cause.isFailReason(reason) && reason.error instanceof JobPermanentFailure,
  );

const giveUp = (handler: JobHandler | undefined, job: JobRow, reason: string) =>
  handler?.onGiveUp === undefined
    ? Effect.void
    : // the handler's own bookkeeping must not take the worker down with it
      handler
        .onGiveUp(job, reason)
        .pipe(
          Effect.catchCause((cause) =>
            Effect.logError("job give-up handler failed", { jobId: job.id, cause }),
          ),
        );

const runJob = (job: JobRow, handlers: JobHandlers, options: JobRunnerOptions) =>
  Effect.gen(function* () {
    const handler = handlers[job.type];

    if (handler === undefined) {
      // Nobody can run this, now or later: a job type is code, not data.
      const reason = `no handler registered for job type "${job.type}"`;

      yield* Effect.logError("job has no handler", { jobId: job.id, type: job.type });
      yield* JobMutations.failJob(job.id, reason);

      return;
    }

    const exit = yield* Effect.exit(handler.run(job));

    if (Exit.isSuccess(exit)) {
      yield* JobMutations.completeJob(job.id);
      yield* Effect.logInfo("job succeeded", { jobId: job.id, type: job.type });

      return;
    }

    const reason = describeCause(exit.cause);

    if (isPermanent(exit.cause)) {
      yield* JobMutations.failJob(job.id, reason);
      yield* giveUp(handler, job, reason);
      yield* Effect.logWarning("job failed permanently", { jobId: job.id, reason });

      return;
    }

    const decision = yield* JobMutations.retryOrFailJob(job, {
      error: reason,
      backoffBase: options.backoffBase,
    });

    if (decision.retried) {
      yield* Effect.logWarning("job attempt failed, will retry", {
        jobId: job.id,
        attempt: job.attempts,
        retryIn: Duration.format(decision.delay),
        reason,
      });

      return;
    }

    yield* giveUp(handler, job, reason);
    yield* Effect.logWarning("job failed after the last attempt", { jobId: job.id, reason });
  }).pipe(
    Effect.withSpan("jobs.run", {
      parent: Option.getOrUndefined(parentSpan(job)),
      attributes: {
        "job.id": job.id,
        "job.type": job.type,
        "job.attempt": job.attempts,
      },
    }),
  );

/**
 * Claims one job and runs it. Returns whether there was anything to do, which
 * is what lets the loop poll slowly when idle and drain quickly when busy.
 *
 * Exported for the tests: a loop that never returns is hard to assert against,
 * so the step is the unit and the loop below is the trivial part.
 */
export const runOnce = (handlers: JobHandlers, options: JobRunnerOptions) =>
  Effect.gen(function* () {
    const claimed = yield* claimNextJob(options.staleAfter);

    if (Option.isNone(claimed)) {
      return false;
    }

    yield* runJob(claimed.value, handlers, options);

    return true;
  });

/**
 * The worker loop. It never fails: a job that fails is recorded and the loop
 * moves on, and a claim that fails — the database is down — is logged and
 * retried after the poll interval. A worker that exits on the first bad job is
 * a worker that needs a human at 3am.
 */
export const runLoop = (handlers: JobHandlers, options: JobRunnerOptions) =>
  Effect.gen(function* () {
    const worked = yield* runOnce(handlers, options).pipe(
      Effect.catchCause((cause) =>
        Effect.logError("job runner iteration failed", { cause }).pipe(Effect.as(false)),
      ),
    );

    if (!worked) {
      yield* Effect.sleep(options.pollInterval);
    }
  }).pipe(Effect.forever);

/**
 * Runs the loop for as long as the layer lives. Provided beside the HTTP server
 * it is a background fiber in the same process; provided alone in `worker.ts`
 * it is a separate deployable. Nothing in the loop knows which it is.
 */
export const layerJobRunner = (
  handlers: JobHandlers,
  options: JobRunnerOptions = defaultRunnerOptions,
): Layer.Layer<never, never, Db> =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      yield* Effect.logInfo("job runner started", {
        types: Object.keys(handlers),
        pollInterval: options.pollInterval,
      });

      yield* Effect.forkScoped(runLoop(handlers, options));
    }),
  );
