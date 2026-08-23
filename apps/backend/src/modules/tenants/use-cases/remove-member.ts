import { Effect, Option } from "effect";
import { AuthContext, authorize, Forbidden } from "../../../shared/auth/AuthContext.ts";
import { NotFound } from "../../../shared/http/errors.ts";
import * as TenantMutations from "../models/mutations.ts";
import { countOwners, findMembership } from "../models/queries.ts";
import { TenantsPolicy } from "../policies.ts";

export const removeMember = (targetUserId: number) =>
  Effect.gen(function* () {
    const { tenant } = yield* AuthContext;
    const target = yield* findMembership(tenant.id, targetUserId);

    if (Option.isNone(target)) {
      return yield* new NotFound();
    }

    yield* authorize(TenantsPolicy.canRemoveMember(targetUserId, target.value.role));

    // the last owner cannot leave or be removed, or the tenant would be orphaned
    if (target.value.role === "owner") {
      const owners = yield* countOwners(tenant.id);

      if (owners <= 1) {
        return yield* new Forbidden();
      }
    }

    return yield* TenantMutations.removeMember(tenant.id, targetUserId);
  });
