import { telemetryLayer } from "@repo/observability/telemetry";
import { Effect, ManagedRuntime } from "effect";

/**
 * One long-lived runtime for everything the server does.
 *
 * It exists because telemetry is stateful: the exporter batches spans and log
 * records and flushes them on a schedule, so it has to outlive a single
 * request. `Effect.runPromise` per call would build and tear down that
 * machinery every time and export nothing.
 *
 * Built lazily on the first request rather than at module load: environment
 * variables are read when the runtime is created, and on a request-scoped
 * runtime module scope runs before the environment exists.
 */
let runtime: ManagedRuntime.ManagedRuntime<never, never> | undefined;

const getRuntime = () => {
  runtime ??= ManagedRuntime.make(telemetryLayer({ serviceName: "web" }));

  return runtime;
};

/**
 * Runs an effect on that runtime, inside a span named after the server
 * function that asked.
 *
 * That span is the root of the trace and the reason the two halves of the
 * system meet: the API client injects it into the outgoing request as a
 * `traceparent` header, and the API parents its own request span on it. One
 * trace then holds the console's click, the HTTP call, the use-case and its
 * SQL.
 */
export const runTraced = <A, E>(name: string, effect: Effect.Effect<A, E>) =>
  getRuntime().runPromiseExit(effect.pipe(Effect.withSpan(name, { kind: "server" })));
