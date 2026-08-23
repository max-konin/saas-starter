import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Config, Effect, Layer } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { AppRoutes } from "./app.ts";
import { DbLive } from "./shared/db/Db.ts";

// The port is configuration, not a constant: the e2e harness runs its own
// instance beside a development one.
const ServerLive = Layer.unwrap(
  Effect.gen(function* () {
    const port = yield* Config.port("PORT").pipe(Config.withDefault(3001));

    return BunHttpServer.layerServer({ port });
  }),
);

const Server = HttpRouter.serve(AppRoutes).pipe(Layer.provide(ServerLive), Layer.provide(DbLive));

BunRuntime.runMain(Layer.launch(Server));
