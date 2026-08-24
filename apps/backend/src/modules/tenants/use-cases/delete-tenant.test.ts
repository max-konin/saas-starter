import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { listTenantsFor } from "../models/queries.ts";
import { deleteTenant } from "./delete-tenant.ts";
import { asMember } from "../../../test/auth.ts";

const { tenants, memberships } = fixtures;

useDatabase();

describe("delete-tenant use-case", () => {
  it.effect("owner can delete the current tenant", () =>
    Effect.gen(function* () {
      yield* Effect.provide(deleteTenant, asMember(memberships.aliceOwnsAcme));

      const rows = yield* listTenantsFor(fixtures.users.alice.id);

      assert.isFalse(rows.some((t) => t.id === tenants.acme.id));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("admin is forbidden to delete the tenant", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(deleteTenant, asMember(memberships.bobAdminAtAcme)),
      );

      assert.instanceOf(error, NotPermitted);

      const rows = yield* listTenantsFor(fixtures.users.alice.id);

      assert.isTrue(rows.some((t) => t.id === tenants.acme.id));
    }).pipe(Effect.provide(DbLive)),
  );
});
