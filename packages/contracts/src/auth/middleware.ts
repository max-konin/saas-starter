import { HttpApiError, HttpApiMiddleware } from "effect/unstable/httpapi";
import { AuthContext } from "./AuthContext.ts";
import { Identity } from "./Identity.ts";

/**
 * Endpoints tagged with this middleware are authenticated: the handler receives
 * `AuthContext`, and the endpoint may answer 401 or 403.
 *
 * How identity travels on the wire is deliberately not part of the contract —
 * the server implements the middleware, the client's HTTP layer decorates the
 * request. Swapping the dev header stub for real sessions touches neither this
 * declaration nor any endpoint.
 */
export class AuthMiddleware extends HttpApiMiddleware.Service<
  AuthMiddleware,
  { provides: AuthContext }
>()("app/AuthMiddleware", {
  error: [HttpApiError.Unauthorized, HttpApiError.Forbidden],
}) {}

/**
 * Authenticated, but not tenant-scoped: the handler receives `Identity` only.
 * For endpoints that exist before a tenant does — listing the caller's tenants,
 * creating one. The same wire-format caveat as above applies.
 */
export class IdentityMiddleware extends HttpApiMiddleware.Service<
  IdentityMiddleware,
  { provides: Identity }
>()("app/IdentityMiddleware", {
  error: [HttpApiError.Unauthorized],
}) {}
