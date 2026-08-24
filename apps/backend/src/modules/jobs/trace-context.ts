import { Effect } from "effect";
import * as HttpTraceContext from "effect/unstable/http/HttpTraceContext";

/**
 * The current span as a W3C `traceparent`, to be stored on a job.
 *
 * This is the enqueueing half of what makes a background job show up on the
 * trace of the request that asked for it: the header is written here, and
 * `runner.ts` parents the worker's span on it when the job is claimed.
 *
 * Absent when nothing is tracing — telemetry is optional in this template, and
 * a queue that only works with a collector running would be a poor trade.
 */
export const currentTraceparent = Effect.currentSpan.pipe(
  Effect.map((span) => HttpTraceContext.toHeaders(span).traceparent ?? null),
  Effect.catchCause(() => Effect.succeed(null)),
);
