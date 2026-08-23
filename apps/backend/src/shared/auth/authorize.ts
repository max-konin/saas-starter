import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { hasMinRole, type Actor, type Role } from "@repo/policies/roles";
import { Effect } from "effect";
import { NotPermitted } from "./errors.ts";

/** The membership the caller acts under, narrowed to what policies read. */
export const currentActor = Effect.gen(function* () {
  const { user, membership } = yield* AuthContext;

  return { userId: user.id, role: membership.role } satisfies Actor;
});

/**
 * Runs a policy from @repo/policies against the caller. This is the enforcing
 * boundary — the console evaluates the same predicates, but only to decide what
 * to offer.
 */
export const authorize = (predicate: (actor: Actor) => boolean) =>
  Effect.gen(function* () {
    const actor = yield* currentActor;

    if (!predicate(actor)) {
      return yield* new NotPermitted();
    }
  });

export const requireRole = (minRole: Role) => authorize((actor) => hasMinRole(actor.role, minRole));
