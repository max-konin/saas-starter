import { Effect, Option } from "effect";
import { AuthContext, authorize, Forbidden } from "../../../shared/auth/AuthContext.ts";
import { NotFound } from "../../../shared/http/errors.ts";
import type { MembershipRole } from "../models/Membership.ts";
import * as TenantMutations from "../models/mutations.ts";
import { countOwners, findMembership } from "../models/queries.ts";
import { TenantsPolicy } from "../policies.ts";

export const changeMemberRole = (targetUserId: number, role: MembershipRole) =>
  Effect.gen(function* () {
    yield* authorize(TenantsPolicy.canChangeRole);

    const { tenant } = yield* AuthContext;
    const target = yield* findMembership(tenant.id, targetUserId);

    if (Option.isNone(target)) {
      return yield* new NotFound();
    }

    // the last owner cannot be demoted, or the tenant would be orphaned
    if (target.value.role === "owner" && role !== "owner") {
      const owners = yield* countOwners(tenant.id);

      if (owners <= 1) {
        return yield* new Forbidden();
      }
    }

    const updated = yield* TenantMutations.updateMemberRole(tenant.id, targetUserId, role);

    if (Option.isNone(updated)) {
      return yield* new NotFound();
    }

    return updated.value;
  });
