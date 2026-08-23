import { AuthContext, type AuthContextData } from "@repo/contracts/auth/AuthContext";
import { Identity } from "@repo/contracts/auth/Identity";
import { AuthMiddleware, IdentityMiddleware } from "@repo/contracts/auth/middleware";
import { Context, Effect, Layer, Option } from "effect";
import { Headers, HttpServerRequest } from "effect/unstable/http";
import { HttpApiError } from "effect/unstable/httpapi";
import type { DbError } from "../db/Db.ts";

export class MembershipLookup extends Context.Service<
  MembershipLookup,
  {
    readonly find: (
      tenantId: number,
      userId: number,
    ) => Effect.Effect<Option.Option<AuthContextData["membership"]>, DbError>;
  }
>()("app/MembershipLookup") {}

const headerId = (headers: Headers.Headers, name: string) =>
  Headers.get(name)(headers).pipe(
    Option.map(Number),
    Option.filter((value) => Number.isSafeInteger(value) && value > 0),
  );

// Test/dev stub: identifies the caller by plain headers until real
// session-based authentication replaces this effect. The contract does not
// name these headers, so replacing this is a server-side change only.
const authContextFromHeaders = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const lookup = yield* MembershipLookup;

  const userId = headerId(request.headers, "x-user-id");
  const tenantId = headerId(request.headers, "x-tenant-id");

  if (Option.isNone(userId) || Option.isNone(tenantId)) {
    return yield* new HttpApiError.Unauthorized();
  }

  const membership = yield* lookup.find(tenantId.value, userId.value);

  if (Option.isNone(membership)) {
    return yield* new HttpApiError.Forbidden();
  }

  return {
    user: { id: userId.value },
    tenant: { id: tenantId.value },
    membership: membership.value,
  } satisfies AuthContextData;
});

/** Implements the middleware the contract declares on every private endpoint. */
export const AuthMiddlewareLive = Layer.effect(
  AuthMiddleware,
  Effect.gen(function* () {
    const lookup = yield* MembershipLookup;

    return (httpEffect) =>
      Effect.gen(function* () {
        const context = yield* authContextFromHeaders.pipe(
          Effect.provideService(MembershipLookup, lookup),
          // a lookup failure is infrastructure, not an authorization answer
          Effect.catchTag("DbError", Effect.die),
        );

        return yield* Effect.provideService(httpEffect, AuthContext, context).pipe(
          withActor({ userId: context.user.id, tenantId: context.tenant.id }),
        );
      });
  }),
);

/**
 * Who is acting, said once per request rather than in every use-case: the
 * annotations reach every log line the request produces, and the attributes
 * reach the request span, so a trace can be found by the person who caused it.
 * Ids only — a log pipeline is not the place for names or email addresses.
 */
const withActor =
  (actor: { readonly userId: number; readonly tenantId?: number }) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.gen(function* () {
      yield* Effect.annotateCurrentSpan({
        "user.id": actor.userId,
        ...(actor.tenantId === undefined ? {} : { "tenant.id": actor.tenantId }),
      });

      return yield* effect;
    }).pipe(Effect.annotateLogs(actor));

/**
 * The identity half of the same stub: `x-user-id` alone, no tenant. Endpoints
 * under this middleware act on the caller's own resources across tenants, so
 * there is no membership to look up — scoping happens in their queries.
 */
export const IdentityMiddlewareLive = Layer.succeed(IdentityMiddleware, (httpEffect) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const userId = headerId(request.headers, "x-user-id");

    if (Option.isNone(userId)) {
      return yield* new HttpApiError.Unauthorized();
    }

    return yield* Effect.provideService(httpEffect, Identity, { userId: userId.value }).pipe(
      withActor({ userId: userId.value }),
    );
  }),
);
