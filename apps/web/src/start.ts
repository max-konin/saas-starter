import { createMiddleware, createStart } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

/**
 * Request middleware runs for every server request — document renders, server
 * routes and server functions alike.
 */
const requestId = createMiddleware().server(({ next }) => {
  setResponseHeader("x-request-id", crypto.randomUUID());

  return next();
});

export const startInstance = createStart(() => ({
  // Server-render by default; routes opt down individually via `ssr`.
  defaultSsr: true,
  requestMiddleware: [requestId],
}));
