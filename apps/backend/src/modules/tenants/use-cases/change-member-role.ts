import { AuthContext } from "@repo/contracts/auth/AuthContext";
import type { Role } from "@repo/policies/roles";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { MembershipNotFound, TenantMustKeepAnOwner } from "../errors.ts";
import * as TenantMutations from "../models/mutations.ts";
import { countOwners, findMembership } from "../models/queries.ts";

export const changeMemberRole = (targetUserId: number, role: Role) =>
  Effect.gen(function* () {
    yield* authorize(TenantsPolicy.canChangeRole);

    const { tenant } = yield* AuthContext;
    const target = yield* findMembership(tenant.id, targetUserId);

    if (Option.isNone(target)) {
      return yield* new MembershipNotFound();
    }

    const owners = yield* countOwners(tenant.id);

    if (!TenantsPolicy.keepsAnOwnerAfterRoleChange(target.value.role, role, owners)) {
      return yield* new TenantMustKeepAnOwner();
    }

    const updated = yield* TenantMutations.updateMemberRole(tenant.id, targetUserId, role);

    if (Option.isNone(updated)) {
      return yield* new MembershipNotFound();
    }

    return updated.value;
  });
