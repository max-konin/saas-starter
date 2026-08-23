// The `.server.ts` suffix opts this module into Start's import protection: if a
// client bundle ever reaches it, the build fails instead of shipping it.
// Server-only work — env, secrets, database handles — belongs behind a file
// like this one, reached only from a server function or a server route.

export type RuntimeInfo = {
  readonly appName: string;
  readonly environment: string;
  readonly renderedAt: string;
};

/**
 * Env is read here, per request — never at module scope, where the value would
 * be captured at build time and read as undefined on request-scoped runtimes.
 */
export const getRuntimeInfo = (): RuntimeInfo => ({
  appName: process.env.APP_NAME ?? "SaaS Starter Console",
  environment: process.env.NODE_ENV ?? "development",
  renderedAt: new Date().toISOString(),
});
