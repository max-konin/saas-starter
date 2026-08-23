import { ApiClient } from "@repo/api-client/ApiClient";
import { createServerFn } from "@tanstack/react-start";
import { Effect } from "effect";
import { sessionMiddleware } from "../auth/auth-middleware";
import { runBackend } from "../backend/run.server";
import { getRuntimeInfo } from "./runtime.server";

/**
 * The RPC boundary. Handlers run only on the server; the client build replaces
 * each one with a fetch stub, which is why importing `*.server.ts` modules is
 * safe here and not in the route files that call these.
 *
 * A server function is a public endpoint reachable without rendering the route
 * that calls it, so each handler validates its own input and enforces its own
 * authorization — `beforeLoad` is navigation UX, not the data boundary.
 */
export const getServerInfo = createServerFn({ method: "GET" })
  .middleware([sessionMiddleware])
  .handler(async ({ context }) => ({
    ...getRuntimeInfo(),
    operator: context.session.operator,
    // Proves the derived API client is wired end to end without making the
    // console unusable when the API is down.
    tenantCount: await runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return (yield* client.tenants.list()).length;
      }),
    ).catch(() => undefined),
  }));
