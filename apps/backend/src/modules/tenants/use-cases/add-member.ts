import { Effect } from "effect";
import { AuthContext, authorize } from "../../../shared/auth/AuthContext.ts";
import type { AddMemberInput } from "../models/Membership.ts";
import * as TenantMutations from "../models/mutations.ts";
import { TenantsPolicy } from "../policies.ts";

export const addMember = (input: AddMemberInput) =>
  Effect.gen(function* () {
    const role = input.role ?? "member";

    yield* authorize(TenantsPolicy.canAddMember(role));

    const { tenant } = yield* AuthContext;

    return yield* TenantMutations.addMember({ tenantId: tenant.id, userId: input.userId, role });
  });
