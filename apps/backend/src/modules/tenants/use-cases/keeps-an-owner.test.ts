import { assert, describe, it } from "@effect/vitest";
import { roles } from "@repo/policies/roles";
import { Arbitrary, Effect, Option, Schema } from "effect";
import { fixtures } from "../../../db/fixtures.ts";
import { seedDatabase } from "../../../db/seed.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { findMembership, lockOwners } from "../models/queries.ts";
import { addMember } from "./add-member.ts";
import { changeMemberRole } from "./change-member-role.ts";
import { removeMember } from "./remove-member.ts";

const { tenants, users } = fixtures;

/**
 * The example tests pin one scenario each; this one lets a generator write the
 * scenarios. Any sequence of adds, role changes and removals, by any of acme's
 * people — including dave, who starts outside it — must leave acme an owner.
 * A failure shrinks to the shortest sequence that orphans the tenant.
 */

const Person = Schema.Literals(["alice", "bob", "carol", "dave"]);
const Role = Schema.Literals(roles);

const Command = Schema.Union([
  Schema.Struct({ op: Schema.Literal("add"), actor: Person, target: Person, role: Role }),
  Schema.Struct({ op: Schema.Literal("changeRole"), actor: Person, target: Person, role: Role }),
  Schema.Struct({ op: Schema.Literal("remove"), actor: Person, target: Person }),
]);

type Command = typeof Command.Type;

const anyCommands = Arbitrary.array(Arbitrary.schema(Command), { maxLength: 12 });

// one Effect.gen rather than a switch returning three Effect types, whose union
// TypeScript cannot carry through the pipe below
const useCaseFor = (command: Command) =>
  Effect.gen(function* () {
    const target = users[command.target].id;

    switch (command.op) {
      case "add":
        yield* addMember({ userId: target, role: command.role });
        return;
      case "changeRole":
        yield* changeMemberRole(target, command.role);
        return;
      case "remove":
        yield* removeMember(target);
        return;
    }
  });

/**
 * Runs a command the way a request would: as the actor's membership as it is
 * now, so a demoted owner acts as what they were demoted to. Someone outside
 * the tenant never reaches a use-case — the auth middleware turns them away.
 */
const perform = (command: Command) =>
  Effect.gen(function* () {
    const membership = yield* findMembership(tenants.acme.id, users[command.actor].id);

    if (Option.isNone(membership)) {
      return;
    }

    yield* useCaseFor(command).pipe(
      Effect.provide(asMember(membership.value)),
      // A refusal is an outcome, not a failure of this test: that is what the
      // rules are for. A database error is neither, and fails the property.
      Effect.catchIf(
        (error) => error._tag !== "DbError",
        () => Effect.void,
      ),
    );
  });

useDatabase();

describe("the tenant keeps an owner", () => {
  it.effect.prop(
    "whatever its members do to each other",
    { commands: anyCommands },
    ({ commands }) =>
      Effect.gen(function* () {
        yield* seedDatabase;

        for (const [step, command] of commands.entries()) {
          yield* perform(command);

          const owners = yield* lockOwners(tenants.acme.id);

          assert.isAtLeast(owners, 1, `no owner left after step ${step + 1}`);
        }
      }).pipe(Effect.provide(DbLive)),
    { timeout: 60_000, arbitrary: { runs: 100 } },
  );
});
