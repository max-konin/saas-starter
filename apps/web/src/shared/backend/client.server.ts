import { layer, type ApiClient } from "@repo/api-client/ApiClient";
import type { Layer } from "effect";
import { resolveIdentity } from "../auth/identity.server";

/**
 * The browser never talks to the API directly: server functions do, through
 * this layer. Identity stays server-side, there is no CORS to arrange, and
 * neither Effect nor the API client is linked into the client bundle.
 *
 * Env is read here, per request — never at module scope, where the value would
 * be captured at build time and read as undefined on request-scoped runtimes.
 *
 * @param tenantId the tenant the request acts within. The API scopes its member
 * endpoints to the caller's tenant rather than to a path segment, so this is
 * what decides which workspace is being administered.
 */
export const backendLayer = (tenantId?: number): Layer.Layer<ApiClient> => {
  const identity = resolveIdentity();

  return layer({
    baseUrl: process.env.API_URL ?? "http://localhost:3001",
    headers: {
      "x-user-id": String(identity.userId),
      ...(tenantId === undefined ? {} : { "x-tenant-id": String(tenantId) }),
    },
  });
};
