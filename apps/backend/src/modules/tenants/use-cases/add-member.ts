import { AuthContext } from "@repo/contracts/auth/AuthContext";
import type { AddMemberInput } from "@repo/contracts/tenants/inputs";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { isForeignKeyViolation, isUniqueViolation } from "../../../shared/db/Db.ts";
import { MembershipConflict } from "../errors.ts";
import * as TenantMutations from "../models/mutations.ts";

export const addMember = Effect.fn("tenants.addMember")(function* (input: AddMemberInput) {
  const role = input.role ?? "member";

  yield* Effect.annotateCurrentSpan({ "member.user_id": input.userId, "member.role": role });

  yield* authorize(TenantsPolicy.canAddMember(role));

  const { tenant } = yield* AuthContext;

  const inserted = TenantMutations.addMember({
    tenantId: tenant.id,
    userId: input.userId,
    role,
  });

  // only the two constraint violations are the caller's fault — a duplicate
  // membership (23505) or an unknown user id (23503); anything else is
  // infrastructure and stays a DbError
  const membership = yield* Effect.catchTag(inserted, "DbError", (error) =>
    Effect.fail(
      isUniqueViolation(error) || isForeignKeyViolation(error) ? new MembershipConflict() : error,
    ),
  );

  yield* Effect.logInfo("member added", { userId: input.userId, role });

  return membership;
});
