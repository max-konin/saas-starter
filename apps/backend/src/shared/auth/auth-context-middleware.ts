import { Context, Effect, Option } from "effect";
import { Headers, HttpServerRequest } from "effect/unstable/http";
import type { DbError } from "../db/Db.ts";
import { AuthContext, type AuthContextData, Forbidden, Unauthorized } from "./AuthContext.ts";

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
// session-based authentication replaces this effect.
export const authContextFromHeaders = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const lookup = yield* MembershipLookup;

  const userId = headerId(request.headers, "x-user-id");
  const tenantId = headerId(request.headers, "x-tenant-id");

  if (Option.isNone(userId) || Option.isNone(tenantId)) {
    return yield* new Unauthorized();
  }

  const membership = yield* lookup.find(tenantId.value, userId.value);

  if (Option.isNone(membership)) {
    return yield* new Forbidden();
  }

  return {
    user: { id: userId.value },
    tenant: { id: tenantId.value },
    membership: membership.value,
  };
});

export const withAuthContext = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.gen(function* () {
    const ctx = yield* authContextFromHeaders;

    return yield* Effect.provideService(effect, AuthContext, ctx);
  });
