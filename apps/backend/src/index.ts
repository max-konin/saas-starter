import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { Layer } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { AppRoutes } from "./app.ts";
import { DbLive } from "./shared/db/Db.ts";

const Server = HttpRouter.serve(AppRoutes).pipe(
  Layer.provide(BunHttpServer.layerServer({ port: 3001 })),
  Layer.provide(DbLive),
);

BunRuntime.runMain(Layer.launch(Server));
