import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { useDatabase } from "../../../test/db.ts";
import { addMember } from "../models/mutations.ts";
import { lockOwners } from "../models/queries.ts";
import { removeMember } from "./remove-member.ts";
import { asMember } from "../../../test/auth.ts";

const { users, tenants, memberships } = fixtures;

useDatabase();

describe("last-owner invariant under concurrency", () => {
  it.effect("two concurrent owner removals cannot both succeed", () =>
    Effect.gen(function* () {
      // two owners: alice (fixture) and dave (promoted here)
      const daveAsOwner = yield* addMember({
        tenantId: tenants.acme.id,
        userId: users.dave.id,
        role: "owner",
      });

      // each owner removes the other at the same time; without the row lock in
      // `lockOwners` both would count two owners and both would proceed
      const [aliceRemovesDave, daveRemovesAlice] = yield* Effect.all(
        [
          Effect.result(
            Effect.provide(removeMember(users.dave.id), asMember(memberships.aliceOwnsAcme)),
          ),
          Effect.result(Effect.provide(removeMember(users.alice.id), asMember(daveAsOwner))),
        ],
        { concurrency: 2 },
      );

      const succeeded = [aliceRemovesDave, daveRemovesAlice].filter(
        (result) => result._tag === "Success",
      );

      assert.lengthOf(succeeded, 1);

      const owners = yield* lockOwners(tenants.acme.id);

      assert.strictEqual(owners, 1);
    }).pipe(Effect.provide(DbLive)),
  );
});
