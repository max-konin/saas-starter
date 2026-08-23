import { Layer } from "effect";
import { HttpRouter, HttpServerResponse } from "effect/unstable/http";
import { TenantsRoutes } from "./modules/tenants/http/routes.ts";

const HelloRoute = HttpRouter.add("GET", "/hello", HttpServerResponse.text("Hello, World!"));

export const AppRoutes = Layer.mergeAll(HelloRoute, TenantsRoutes);
