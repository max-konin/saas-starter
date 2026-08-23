import { assert, describe, it } from "@effect/vitest";
import { Identity } from "@repo/contracts/auth/Identity";
import { Effect, Layer, Option } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { useDatabase } from "../../../test/db.ts";
import { TenantSlugTaken } from "../errors.ts";
import { findMembership, listTenantsFor } from "../models/queries.ts";
import { createTenant } from "./create-tenant.ts";

const { users, tenants } = fixtures;

const asIdentity = (user: { id: number }) => Layer.succeed(Identity, { userId: user.id });

useDatabase();

describe("create-tenant use-case", () => {
  it.effect("creates the tenant and its first owner atomically", () =>
    Effect.gen(function* () {
      const tenant = yield* Effect.provide(
        createTenant({ name: "New Co", slug: "new-co" }),
        asIdentity(users.dave),
      );

      const membership = yield* findMembership(tenant.id, users.dave.id);

      assert.isTrue(Option.isSome(membership));
      assert.strictEqual(Option.getOrThrow(membership).role, "owner");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a taken slug fails with TenantSlugTaken and leaves no orphan rows", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(
          createTenant({ name: "Copycat", slug: tenants.acme.slug }),
          asIdentity(users.dave),
        ),
      );

      assert.instanceOf(error, TenantSlugTaken);

      // the transaction rolled back: dave gained no membership anywhere
      const davesTenants = yield* listTenantsFor(users.dave.id);

      assert.lengthOf(davesTenants, 0);
    }).pipe(Effect.provide(DbLive)),
  );
});
