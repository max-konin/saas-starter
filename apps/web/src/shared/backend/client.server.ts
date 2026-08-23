import { layer, type ApiClient } from "@repo/api-client/ApiClient";
import { getCookie } from "@tanstack/react-start/server";
import type { Layer } from "effect";

/**
 * The browser never talks to the API directly: server functions do, through
 * this layer. Identity stays server-side, there is no CORS to arrange, and
 * neither Effect nor the API client is linked into the client bundle.
 *
 * Env is read here, per request — never at module scope, where the value would
 * be captured at build time and read as undefined on request-scoped runtimes.
 */
export const backendLayer = (): Layer.Layer<ApiClient> => {
  const userId = getCookie("demo_user_id") ?? process.env.DEMO_USER_ID;
  const tenantId = getCookie("demo_tenant_id") ?? process.env.DEMO_TENANT_ID;

  return layer({
    baseUrl: process.env.API_URL ?? "http://localhost:3001",
    // Dev stub, mirroring the backend's header auth. Real sessions replace this
    // function and nothing else: the contract never named these headers.
    headers: userId && tenantId ? { "x-user-id": userId, "x-tenant-id": tenantId } : undefined,
  });
};
