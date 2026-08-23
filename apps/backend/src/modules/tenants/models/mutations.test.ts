import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { DbError, DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import {
  addMember,
  deleteTenant,
  insertTenant,
  removeMember,
  updateMemberRole,
} from "./mutations.ts";
import { findMembership, listTenantsFor } from "./queries.ts";

const { users, tenants } = fixtures;

useDatabase();

describe("tenant mutations", () => {
  it.effect("insertTenant returns the created tenant with generated fields", () =>
    Effect.gen(function* () {
      const tenant = yield* insertTenant({ name: "New Co", slug: "new-co" });

      assert.strictEqual(tenant.slug, "new-co");
      assert.strictEqual(tenant.name, "New Co");
      assert.isNumber(tenant.id);
      assert.instanceOf(tenant.createdAt, Date);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("insertTenant fails with DbError on duplicate slug", () =>
    Effect.gen(function* () {
      const result = yield* Effect.flip(insertTenant({ name: "Copycat", slug: tenants.acme.slug }));

      assert.instanceOf(result, DbError);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("deleteTenant removes the tenant and cascades memberships", () =>
    Effect.gen(function* () {
      yield* deleteTenant(tenants.acme.id);

      const rows = yield* listTenantsFor(users.alice.id);
      const membership = yield* findMembership(tenants.acme.id, users.alice.id);

      assert.isFalse(rows.some((tenant) => tenant.id === tenants.acme.id));
      assert.isTrue(Option.isNone(membership));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("addMember defaults the role to member and enforces uniqueness", () =>
    Effect.gen(function* () {
      const membership = yield* addMember({ tenantId: tenants.acme.id, userId: users.dave.id });

      assert.strictEqual(membership.role, "member");

      const duplicate = yield* Effect.flip(
        addMember({ tenantId: tenants.acme.id, userId: users.carol.id }),
      );

      assert.instanceOf(duplicate, DbError);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("removeMember deletes only the targeted membership and reports it", () =>
    Effect.gen(function* () {
      const removed = yield* removeMember(tenants.acme.id, users.carol.id);
      const removedAgain = yield* removeMember(tenants.acme.id, users.carol.id);

      const gone = yield* findMembership(tenants.acme.id, users.carol.id);
      const kept = yield* findMembership(tenants.acme.id, users.bob.id);

      assert.isTrue(removed);
      assert.isFalse(removedAgain);
      assert.isTrue(Option.isNone(gone));
      assert.isTrue(Option.isSome(kept));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("updateMemberRole changes the role and returns the membership", () =>
    Effect.gen(function* () {
      const updated = yield* updateMemberRole(tenants.acme.id, users.carol.id, "admin");

      assert.isTrue(Option.isSome(updated));
      assert.strictEqual(Option.getOrThrow(updated).role, "admin");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("updateMemberRole returns none for a missing membership", () =>
    Effect.gen(function* () {
      const updated = yield* updateMemberRole(tenants.acme.id, users.dave.id, "admin");

      assert.isTrue(Option.isNone(updated));
    }).pipe(Effect.provide(DbLive)),
  );
});
