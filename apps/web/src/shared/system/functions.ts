import { createServerFn } from "@tanstack/react-start";
import { resolveIdentity } from "../auth/identity.server";
import { getRuntimeInfo } from "./runtime.server";

/**
 * The RPC boundary for the shell. Handlers run only on the server; the client
 * build replaces each one with a fetch stub, which is why importing
 * `*.server.ts` modules is safe here and not in the route files that call these.
 */
export const getServerInfo = createServerFn({ method: "GET" }).handler(() => ({
  ...getRuntimeInfo(),
  identity: resolveIdentity(),
}));
