import { BunHttpServer } from "@effect/platform-bun";
import { Api } from "@repo/contracts/api";
import { Layer } from "effect";
import { HttpApiBuilder } from "effect/unstable/httpapi";
import { ContactsApiLive } from "./modules/contacts/http/handlers.ts";
import { TenantsApiLive } from "./modules/tenants/http/handlers.ts";
import { MembershipLookupLive } from "./modules/tenants/membership-lookup.ts";
import { AuthMiddlewareLive, IdentityMiddlewareLive } from "./shared/auth/auth-middleware.ts";

/**
 * The contract mounted on the router, with its handlers and its middleware.
 * What is left to provide from outside is the database and the HTTP platform,
 * which is what separates `index.ts` from the test harness.
 */
export const AppRoutes = HttpApiBuilder.layer(Api).pipe(
  Layer.provide(TenantsApiLive),
  Layer.provide(ContactsApiLive),
  Layer.provide(AuthMiddlewareLive),
  Layer.provide(IdentityMiddlewareLive),
  Layer.provide(MembershipLookupLive),
  Layer.provide(BunHttpServer.layerHttpServices),
);
