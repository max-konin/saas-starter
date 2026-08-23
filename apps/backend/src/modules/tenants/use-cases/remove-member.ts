import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { MembershipNotFound, TenantMustKeepAnOwner } from "../errors.ts";
import * as TenantMutations from "../models/mutations.ts";
import { countOwners, findMembership } from "../models/queries.ts";

export const removeMember = (targetUserId: number) =>
  Effect.gen(function* () {
    const { tenant } = yield* AuthContext;
    const target = yield* findMembership(tenant.id, targetUserId);

    if (Option.isNone(target)) {
      return yield* new MembershipNotFound();
    }

    yield* authorize(TenantsPolicy.canRemoveMember(targetUserId, target.value.role));

    const owners = yield* countOwners(tenant.id);

    if (!TenantsPolicy.keepsAnOwnerAfterRemoval(target.value.role, owners)) {
      return yield* new TenantMustKeepAnOwner();
    }

    return yield* TenantMutations.removeMember(tenant.id, targetUserId);
  });
