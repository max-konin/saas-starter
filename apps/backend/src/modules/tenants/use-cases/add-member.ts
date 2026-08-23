import { AuthContext } from "@repo/contracts/auth/AuthContext";
import type { AddMemberInput } from "@repo/contracts/tenants/inputs";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { MembershipConflict } from "../errors.ts";
import * as TenantMutations from "../models/mutations.ts";

export const addMember = (input: AddMemberInput) =>
  Effect.gen(function* () {
    const role = input.role ?? "member";

    yield* authorize(TenantsPolicy.canAddMember(role));

    const { tenant } = yield* AuthContext;

    return yield* TenantMutations.addMember({
      tenantId: tenant.id,
      userId: input.userId,
      role,
    }).pipe(Effect.catchTag("DbError", () => new MembershipConflict()));
  });
