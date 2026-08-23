import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { listMembers } from "../models/queries.ts";

/**
 * The policy is trivially true — membership itself is the permission — but the
 * rule is enforced here so it holds everywhere it is stated: every endpoint
 * consults a predicate the console can evaluate too.
 */
export const listTenantMembers = Effect.gen(function* () {
  yield* authorize(TenantsPolicy.canListMembers);

  const { tenant } = yield* AuthContext;

  return yield* listMembers(tenant.id);
}).pipe(Effect.withSpan("tenants.listMembers"));
