import { Context, Data, Effect } from "effect";
import { HttpServerRespondable, HttpServerResponse } from "effect/unstable/http";
import { hasMinRole, type Role } from "./roles.ts";

export class Unauthorized extends Data.TaggedError("Unauthorized")<{}> {
  [HttpServerRespondable.symbol]() {
    return Effect.succeed(HttpServerResponse.empty({ status: 401 }));
  }
}

export class Forbidden extends Data.TaggedError("Forbidden")<{}> {
  [HttpServerRespondable.symbol]() {
    return Effect.succeed(HttpServerResponse.empty({ status: 403 }));
  }
}

export interface AuthContextData {
  readonly user: { readonly id: number };
  readonly tenant: { readonly id: number };
  readonly membership: {
    readonly role: Role;
    readonly userId: number;
    readonly tenantId: number;
  };
}

export class AuthContext extends Context.Service<AuthContext, AuthContextData>()(
  "app/AuthContext",
) {}

export const authorize = (predicate: (ctx: AuthContextData) => boolean) =>
  Effect.gen(function* () {
    const ctx = yield* AuthContext;

    if (!predicate(ctx)) {
      return yield* new Forbidden();
    }
  });

export const requireRole = (minRole: Role) =>
  authorize((ctx) => hasMinRole(ctx.membership.role, minRole));
