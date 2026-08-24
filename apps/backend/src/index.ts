import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { telemetryLayer } from "@repo/observability/telemetry";
import { Config, Effect, Layer } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { AppRoutes } from "./app.ts";
import { jobHandlers } from "./job-handlers.ts";
import { layerJobRunner } from "./modules/jobs/runner.ts";
import { DbLive } from "./shared/db/Db.ts";

// The port is configuration, not a constant: the e2e harness runs its own
// instance beside a development one.
const ServerLive = Layer.unwrap(
  Effect.gen(function* () {
    const port = yield* Config.port("PORT").pipe(Config.withDefault(3001));

    return BunHttpServer.layerServer({ port });
  }),
);

/**
 * Background jobs run in this process unless told otherwise, which is what
 * keeps `bun run dev` and the e2e suite to a single command. Set
 * `INLINE_WORKER=false` and run `bun run worker` to have them processed by a
 * separate deployable instead — see `worker.ts`.
 */
const WorkerLive = Layer.unwrap(
  Effect.gen(function* () {
    const inline = yield* Config.boolean("INLINE_WORKER").pipe(Config.withDefault(true));

    return inline ? layerJobRunner(jobHandlers) : Layer.empty;
  }),
);

/**
 * The span per request is not configured here: `HttpEffect.toHandled` always
 * opens one, and it parents that span on the caller's `traceparent` header. A
 * click in the console and the SQL it caused therefore land on one trace —
 * adding `HttpMiddleware.tracer` on top only produces a second, empty span.
 *
 * What the telemetry layer decides is where those spans go, and whether they
 * go anywhere at all.
 */
const Server = Layer.mergeAll(HttpRouter.serve(AppRoutes), WorkerLive).pipe(
  Layer.provide(ServerLive),
  Layer.provide(DbLive),
  Layer.provide(telemetryLayer({ serviceName: "backend" })),
);

BunRuntime.runMain(Layer.launch(Server));
