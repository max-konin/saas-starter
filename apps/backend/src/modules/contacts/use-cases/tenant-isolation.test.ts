import { assert, describe, it } from "@effect/vitest";
import { Arbitrary, Effect, Result, Schema } from "effect";
import { fixtures } from "../../../db/fixtures.ts";
import { seedDatabase } from "../../../db/seed.ts";
import { DbLive } from "../../../shared/db/Db.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { addNote } from "./add-note.ts";
import { createContact } from "./create-contact.ts";
import { deleteContact } from "./delete-contact.ts";
import { listContacts } from "./list-contacts.ts";
import { listNotes } from "./list-notes.ts";

const { memberships, tenants } = fixtures;

/**
 * One tenant's address book is invisible to another, whatever the two of them
 * hold. The generator fills both from a small pool of names, so the same
 * address lands in both tenants, and twice in one, far more often than chance
 * in production would — exactly the cases where a missing `tenant_id` shows.
 *
 * Both callers are owners, so a refusal below can only come from the tenant
 * boundary, never from a missing permission.
 */

const Tenant = Schema.Literals(["acme", "globex"]);
const Name = Schema.Literals(["ada", "grace", "alan", "kat", "linus"]);

const anyAdditions = Arbitrary.array(
  Arbitrary.schema(Schema.Struct({ tenant: Tenant, name: Name })),
  {
    maxLength: 10,
  },
);

type TenantName = typeof Tenant.Type;

const owner = {
  acme: asMember(memberships.aliceOwnsAcme),
  globex: asMember(memberships.eveOwnsGlobex),
} as const;

const otherThan = (tenant: TenantName): TenantName => (tenant === "acme" ? "globex" : "acme");

/** What became of an attempt, as a word an assertion message can show. */
const outcomeOf = (result: Result.Result<unknown, { readonly _tag: string }>) =>
  Result.isSuccess(result) ? "succeeded" : result.failure._tag;

const seededEmails = (tenant: TenantName): Array<string> =>
  Object.values(fixtures.contacts)
    .filter((contact) => contact.tenantId === tenants[tenant].id)
    .map((contact) => contact.email);

useDatabase();

describe("tenant isolation", () => {
  it.effect.prop(
    "a tenant sees, and can touch, only its own contacts",
    { additions: anyAdditions },
    ({ additions }) =>
      Effect.gen(function* () {
        yield* seedDatabase;

        const expected = { acme: seededEmails("acme"), globex: seededEmails("globex") };
        const created: Array<{ readonly tenant: TenantName; readonly id: number }> = [];

        for (const { tenant, name } of additions) {
          const email = `${name}@example.dev`;
          const outcome = yield* Effect.result(
            createContact({ email, firstName: name, lastName: "Test" }).pipe(
              Effect.provide(owner[tenant]),
            ),
          );

          // an address is unique within a tenant, and only within one
          const taken = expected[tenant].includes(email);

          assert.strictEqual(
            outcomeOf(outcome),
            taken ? "ContactEmailTaken" : "succeeded",
            `${email} in ${tenant}`,
          );

          if (outcome._tag === "Success") {
            expected[tenant].push(email);
            created.push({ tenant, id: outcome.success.id });
          }
        }

        for (const tenant of ["acme", "globex"] as const) {
          const page = yield* listContacts(1).pipe(Effect.provide(owner[tenant]));

          assert.sameMembers(
            page.items.map((contact) => contact.email),
            expected[tenant],
            `${tenant}'s list`,
          );
        }

        for (const { tenant, id } of created) {
          const stranger = owner[otherThan(tenant)];
          const attempts = [
            outcomeOf(yield* Effect.result(deleteContact(id).pipe(Effect.provide(stranger)))),
            outcomeOf(
              yield* Effect.result(
                addNote(id, "Hello from next door.").pipe(Effect.provide(stranger)),
              ),
            ),
            outcomeOf(yield* Effect.result(listNotes(id).pipe(Effect.provide(stranger)))),
          ];

          assert.strictEqual(
            attempts.join(", "),
            "ContactNotFound, ContactNotFound, ContactNotFound",
            `contact ${id} of ${tenant}, reached from next door`,
          );
        }
      }).pipe(Effect.provide(DbLive)),
    { timeout: 60_000, arbitrary: { runs: 100 } },
  );
});
