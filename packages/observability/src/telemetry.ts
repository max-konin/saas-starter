import { Config, Effect, Layer, Logger, Option, References } from "effect";
import { FetchHttpClient } from "effect/unstable/http";
import { Otlp } from "effect/unstable/observability";

export interface TelemetryOptions {
  /**
   * How this process names itself in every trace, log line and metric it
   * exports. A span is worthless in a collector if it does not say who
   * produced it, so there is no default.
   */
  readonly serviceName: string;
}

/**
 * Everything a service needs to be observable, as one layer to provide at the
 * top of the process. Nothing below asks for a tracer or a logger explicitly —
 * `Effect.log*` and `Effect.withSpan` are ambient.
 *
 * It lives in a package rather than in either app because the two halves of a
 * request must agree on how they are observed: same environment variables, same
 * exporter, same log shape. A trace that stops at the network boundary answers
 * none of the questions worth asking.
 */
export const telemetryLayer = (options: TelemetryOptions): Layer.Layer<never> =>
  Layer.mergeAll(
    // the console logger is *provided to* the exporter rather than merged
    // beside it: `Logger.layer` replaces the set of loggers, and the OTLP
    // logger merges with whatever set it finds when it is built. Built side by
    // side, one silently drops the other — and the symptom is an empty Loki
    // with a perfectly healthy stdout.
    exporterLayer(options).pipe(Layer.provideMerge(LoggerLive)),
    LogLevelLive,
  ).pipe(
    // an unreadable `LOG_LEVEL` or `OTEL_EXPORTER_OTLP_ENDPOINT` is a broken
    // deployment, not a condition to recover from: fail at startup, loudly,
    // rather than run half-observed
    Layer.orDie,
  );

/**
 * Traces, logs and metrics leave through a single OTLP endpoint, and the
 * collector — not the application — decides where they land. That is why no
 * vendor is named anywhere in this repository.
 *
 * With no endpoint configured there is no exporter at all: `bun run dev`, the
 * tests and the e2e suite run without a collector listening, and turning
 * telemetry on is one environment variable. See the root README for a local
 * collector that renders it.
 */
const exporterLayer = ({ serviceName }: TelemetryOptions) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const endpoint = yield* Config.option(Config.url("OTEL_EXPORTER_OTLP_ENDPOINT"));

      if (Option.isNone(endpoint)) {
        return Layer.empty;
      }

      return Otlp.layerJson({
        // the exporter appends `/v1/traces` and friends, so the base must not
        // already end in a slash
        baseUrl: endpoint.value.href.replace(/\/$/, ""),
        resource: { serviceName },
      }).pipe(Layer.provide(FetchHttpClient.layer));
    }),
  );

/**
 * Pretty lines for a person reading a terminal, one JSON object per line for
 * anything that ships logs to a machine. The choice is configuration because
 * the same build runs in both places.
 *
 * When the OTLP exporter is on, its logger is added *beside* this one rather
 * than replacing it: stdout stays readable while the same records reach the
 * collector, correlated with the span they were emitted under.
 */
const LoggerLive = Layer.unwrap(
  Effect.gen(function* () {
    const format = yield* Config.literals(["pretty", "json"], "LOG_FORMAT").pipe(
      Config.withDefault("pretty" as const),
    );

    return Logger.layer([format === "json" ? Logger.consoleJson : Logger.consolePretty()]);
  }),
);

const LogLevelLive = Layer.unwrap(
  Effect.gen(function* () {
    const level = yield* Config.logLevel("LOG_LEVEL").pipe(Config.withDefault("Info" as const));

    return Layer.succeed(References.MinimumLogLevel)(level);
  }),
);
