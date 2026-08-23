import { Effect } from "effect";
import { AuthContext, authorize } from "../../../shared/auth/AuthContext.ts";
import * as TenantMutations from "../models/mutations.ts";
import { TenantsPolicy } from "../policies.ts";

export const deleteTenant = Effect.gen(function* () {
  yield* authorize(TenantsPolicy.canDelete);

  const { tenant } = yield* AuthContext;

  return yield* TenantMutations.deleteTenant(tenant.id);
});
