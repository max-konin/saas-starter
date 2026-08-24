import { assert, describe, it } from "@effect/vitest";
import { Effect, Option } from "effect";
import { NotPermitted } from "../../../shared/auth/errors.ts";
import { MembershipNotFound, TenantMustKeepAnOwner } from "../errors.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { useDatabase } from "../../../test/db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { findMembership } from "../models/queries.ts";
import { removeMember } from "./remove-member.ts";
import { asMember } from "../../../test/auth.ts";

const { users, tenants, memberships } = fixtures;

useDatabase();

describe("remove-member use-case", () => {
  it.effect("a member can remove themselves (leave the tenant)", () =>
    Effect.gen(function* () {
      yield* Effect.provide(removeMember(users.carol.id), asMember(memberships.carolMemberAtAcme));

      const gone = yield* findMembership(tenants.acme.id, users.carol.id);

      assert.isTrue(Option.isNone(gone));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("a member is forbidden to remove another member", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(removeMember(users.bob.id), asMember(memberships.carolMemberAtAcme)),
      );

      assert.instanceOf(error, NotPermitted);

      const still = yield* findMembership(tenants.acme.id, users.bob.id);

      assert.isTrue(Option.isSome(still));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("an admin can remove another member", () =>
    Effect.gen(function* () {
      yield* Effect.provide(removeMember(users.carol.id), asMember(memberships.bobAdminAtAcme));

      const gone = yield* findMembership(tenants.acme.id, users.carol.id);

      assert.isTrue(Option.isNone(gone));
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("an admin is forbidden to remove an owner", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(removeMember(users.alice.id), asMember(memberships.bobAdminAtAcme)),
      );

      assert.instanceOf(error, NotPermitted);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("the last owner cannot leave the tenant", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(removeMember(users.alice.id), asMember(memberships.aliceOwnsAcme)),
      );

      assert.instanceOf(error, TenantMustKeepAnOwner);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("removing a non-member is rejected", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        Effect.provide(removeMember(users.dave.id), asMember(memberships.bobAdminAtAcme)),
      );

      assert.instanceOf(error, MembershipNotFound);
    }).pipe(Effect.provide(DbLive)),
  );
});
