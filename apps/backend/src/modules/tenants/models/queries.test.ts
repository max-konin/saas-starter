import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { addMember } from "./mutations.ts";
import { findMembership, listMembers, listTenantsFor, lockOwners } from "./queries.ts";

const { users, tenants } = fixtures;

useDatabase();

describe("tenant queries", () => {
  it.effect("listTenantsFor returns only the tenants the user belongs to", () =>
    Effect.gen(function* () {
      const alicesTenants = yield* listTenantsFor(users.alice.id);
      const evesTenants = yield* listTenantsFor(users.eve.id);
      const davesTenants = yield* listTenantsFor(users.dave.id);

      assert.sameMembers(
        alicesTenants.map((tenant) => tenant.slug),
        [tenants.acme.slug],
      );
      assert.sameMembers(
        evesTenants.map((tenant) => tenant.slug),
        [tenants.globex.slug],
      );
      assert.lengthOf(davesTenants, 0);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("findMembership returns the membership for an existing member", () =>
    Effect.gen(function* () {
      const membership = yield* findMembership(tenants.acme.id, users.alice.id);

      assert.isTrue(Option.isSome(membership));
      assert.strictEqual(Option.getOrThrow(membership).role, "owner");
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("findMembership returns none for a non-member", () =>
    Effect.gen(function* () {
      const membership = yield* findMembership(tenants.acme.id, users.dave.id);

      assert.isTrue(Option.isNone(membership));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("listMembers returns members joined with user data", () =>
    Effect.gen(function* () {
      const members = yield* listMembers(tenants.acme.id);

      assert.lengthOf(members, 3);
      assert.deepInclude(members, {
        userId: users.carol.id,
        email: users.carol.email,
        name: users.carol.name,
        role: "member",
        joinedAt: fixtures.memberships.carolMemberAtAcme.createdAt,
      });
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("lockOwners counts only owners of the given tenant", () =>
    Effect.gen(function* () {
      const initial = yield* lockOwners(tenants.acme.id);

      assert.strictEqual(initial, 1);

      yield* addMember({ tenantId: tenants.acme.id, userId: users.dave.id, role: "owner" });

      const afterPromotion = yield* lockOwners(tenants.acme.id);

      assert.strictEqual(afterPromotion, 2);
    }).pipe(Effect.provide(DbLive)),
  );
});
