import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import * as TenantMutations from "../models/mutations.ts";

export const deleteTenant = Effect.gen(function* () {
  yield* authorize(TenantsPolicy.canDelete);

  const { tenant } = yield* AuthContext;

  const deleted = yield* TenantMutations.deleteTenant(tenant.id);

  yield* Effect.logInfo("tenant deleted");

  return deleted;
}).pipe(Effect.withSpan("tenants.deleteTenant"));
