import { createFileRoute } from "@tanstack/react-router";
import { getRuntimeInfo } from "../../shared/system/runtime.server";

/**
 * A server route, not a server function: the raw HTTP contract is the product
 * here (uptime checks, load balancers). Application code never fetches this —
 * routes call the same server-only module through a server function instead.
 */
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: () =>
        Response.json(
          { status: "ok", ...getRuntimeInfo() },
          { headers: { "cache-control": "no-store" } },
        ),
    },
  },
});
