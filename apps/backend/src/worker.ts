import { BunRuntime } from "@effect/platform-bun";
import { telemetryLayer } from "@repo/observability/telemetry";
import { Layer } from "effect";
import { jobHandlers } from "./job-handlers.ts";
import { layerJobRunner } from "./modules/jobs/runner.ts";
import { DbLive } from "./shared/db/Db.ts";

/**
 * The worker as its own process.
 *
 * The API runs the same loop in-process by default (see `index.ts`), which is
 * what keeps development and the e2e suite to one command. This entrypoint is
 * the other deployment: set `INLINE_WORKER=false` on the API and run this
 * beside it, and background work scales — and fails — separately from serving
 * requests. Nothing in the queue or the handlers changes between the two.
 */
const Worker = layerJobRunner(jobHandlers).pipe(
  Layer.provide(DbLive),
  Layer.provide(telemetryLayer({ serviceName: "worker" })),
);

BunRuntime.runMain(Layer.launch(Worker));
