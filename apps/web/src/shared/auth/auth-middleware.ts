import { createMiddleware } from "@tanstack/react-start";
import { resolveSession } from "./session.server";

/**
 * Server-function middleware. The `.server()` callback is stripped from the
 * client bundle at build time, so `session.server.ts` never crosses over.
 */
export const sessionMiddleware = createMiddleware({ type: "function" }).server(({ next }) =>
  next({ context: { session: resolveSession() } }),
);
