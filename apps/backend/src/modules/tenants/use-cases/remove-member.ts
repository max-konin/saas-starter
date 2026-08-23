import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { Db } from "../../../shared/db/Db.ts";
import { MembershipNotFound, TenantMustKeepAnOwner } from "../errors.ts";
import * as TenantMutations from "../models/mutations.ts";
import { findMembership, lockOwners } from "../models/queries.ts";

/**
 * The lookup runs before `authorize` because the policy needs the target's
 * role. The 404-before-403 this produces reveals nothing: membership within
 * the tenant is visible to every member through `listMembers` anyway.
 *
 * The whole check-then-delete runs in one transaction with the owner rows
 * locked — see `lockOwners` — so two concurrent removals cannot both pass the
 * last-owner check.
 */
export const removeMember = Effect.fn("tenants.removeMember")(function* (targetUserId: number) {
  const { tenant } = yield* AuthContext;
  const db = yield* Db;

  yield* Effect.annotateCurrentSpan({ "member.user_id": targetUserId });

  return yield* db.withTransaction(
    Effect.gen(function* () {
      const target = yield* findMembership(tenant.id, targetUserId);

      if (Option.isNone(target)) {
        return yield* new MembershipNotFound();
      }

      yield* authorize(TenantsPolicy.canRemoveMember(targetUserId, target.value.role));

      const owners = yield* lockOwners(tenant.id);

      if (!TenantsPolicy.keepsAnOwnerAfterRemoval(target.value.role, owners)) {
        yield* Effect.logInfo("member removal refused: tenant would lose its last owner", {
          userId: targetUserId,
        });

        return yield* new TenantMustKeepAnOwner();
      }

      const removed = yield* TenantMutations.removeMember(tenant.id, targetUserId);

      if (!removed) {
        return yield* new MembershipNotFound();
      }

      yield* Effect.logInfo("member removed", { userId: targetUserId });
    }),
  );
});
