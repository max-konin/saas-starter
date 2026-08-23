import { Layer } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { BunHttpServer, BunRuntime } from "@effect/platform-bun";
import { AppRoutes } from "./app.ts";
import { MembershipLookupLive } from "./modules/tenants/membership-lookup.ts";
import { DbLive } from "./shared/db/Db.ts";

const Server = HttpRouter.serve(AppRoutes).pipe(
  Layer.provide(BunHttpServer.layer({ port: 3001 })),
  Layer.provide(MembershipLookupLive),
  Layer.provide(DbLive),
);

BunRuntime.runMain(Layer.launch(Server));
