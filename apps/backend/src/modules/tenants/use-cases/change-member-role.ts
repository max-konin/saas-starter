import { AuthContext } from "@repo/contracts/auth/AuthContext";
import type { Role } from "@repo/policies/roles";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { Db } from "../../../shared/db/Db.ts";
import { MembershipNotFound, TenantMustKeepAnOwner } from "../errors.ts";
import * as TenantMutations from "../models/mutations.ts";
import { findMembership, lockOwners } from "../models/queries.ts";

/**
 * Check-then-write under one transaction with the owner rows locked, so two
 * concurrent demotions cannot both pass the last-owner check.
 */
export const changeMemberRole = Effect.fn("tenants.changeMemberRole")(function* (
  targetUserId: number,
  role: Role,
) {
  yield* Effect.annotateCurrentSpan({ "member.user_id": targetUserId, "member.role": role });

  yield* authorize(TenantsPolicy.canChangeRole);

  const { tenant } = yield* AuthContext;
  const db = yield* Db;

  return yield* db.withTransaction(
    Effect.gen(function* () {
      const target = yield* findMembership(tenant.id, targetUserId);

      if (Option.isNone(target)) {
        return yield* new MembershipNotFound();
      }

      const owners = yield* lockOwners(tenant.id);

      if (!TenantsPolicy.keepsAnOwnerAfterRoleChange(target.value.role, role, owners)) {
        yield* Effect.logInfo("role change refused: tenant would lose its last owner", {
          userId: targetUserId,
          role,
        });

        return yield* new TenantMustKeepAnOwner();
      }

      const updated = yield* TenantMutations.updateMemberRole(tenant.id, targetUserId, role);

      if (Option.isNone(updated)) {
        return yield* new MembershipNotFound();
      }

      yield* Effect.logInfo("member role changed", {
        userId: targetUserId,
        from: target.value.role,
        to: role,
      });

      return updated.value;
    }),
  );
});
