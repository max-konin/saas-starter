import { BunHttpServer } from "@effect/platform-bun";
import { Api } from "@repo/contracts/api";
import { Layer } from "effect";
import { HttpRouter, HttpServerResponse } from "effect/unstable/http";
import { HttpApiBuilder } from "effect/unstable/httpapi";
import { TenantsApiLive } from "./modules/tenants/http/handlers.ts";
import { MembershipLookupLive } from "./modules/tenants/membership-lookup.ts";
import { AuthMiddlewareLive } from "./shared/auth/auth-middleware.ts";

const HelloRoute = HttpRouter.add("GET", "/hello", HttpServerResponse.text("Hello, World!"));

/**
 * The contract mounted on the router, with its handlers and its middleware.
 * What is left to provide from outside is the database and the HTTP platform,
 * which is what separates `index.ts` from the test harness.
 */
const ApiRoutes = HttpApiBuilder.layer(Api).pipe(
  Layer.provide(TenantsApiLive),
  Layer.provide(AuthMiddlewareLive),
  Layer.provide(MembershipLookupLive),
  Layer.provide(BunHttpServer.layerHttpServices),
);

export const AppRoutes = Layer.mergeAll(HelloRoute, ApiRoutes);
