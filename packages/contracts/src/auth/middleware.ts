import { HttpApiError, HttpApiMiddleware } from "effect/unstable/httpapi";
import { AuthContext } from "./AuthContext.ts";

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
