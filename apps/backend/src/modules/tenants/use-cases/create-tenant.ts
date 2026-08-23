import { Identity } from "@repo/contracts/auth/Identity";
import type { CreateTenantInput } from "@repo/contracts/tenants/inputs";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { Effect } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { Db, isForeignKeyViolation, isUniqueViolation } from "../../../shared/db/Db.ts";
import { TenantSlugTaken } from "../errors.ts";
import * as TenantMutations from "../models/mutations.ts";

/**
 * A tenant and its first owner are one fact: a tenant without an owner cannot
 * be administered by anyone, so the two inserts commit together or not at all.
 */
export const createTenant = (input: CreateTenantInput) =>
  Effect.gen(function* () {
    const identity = yield* Identity;

    if (!TenantsPolicy.canCreate(identity)) {
      return yield* new NotPermitted();
    }

    const db = yield* Db;

    const inserted = db.withTransaction(
      Effect.gen(function* () {
        const tenant = yield* TenantMutations.insertTenant(input);

        yield* TenantMutations.addMember({
          tenantId: tenant.id,
          userId: identity.userId,
          role: "owner",
        });

        return tenant;
      }),
    );

    return yield* Effect.catchTag(inserted, "DbError", (error) =>
      Effect.fail(
        isUniqueViolation(error)
          ? new TenantSlugTaken()
          : // the membership references the caller: an unknown user id means
            // the identity itself is not a valid actor
            isForeignKeyViolation(error)
            ? new NotPermitted()
            : error,
      ),
    );
  });
