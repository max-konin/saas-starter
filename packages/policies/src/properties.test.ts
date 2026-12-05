import { assert, describe, it } from "vitest";
import { ContactNotesPolicy, ContactsPolicy } from "./contacts/policies.ts";
import { roles, type Actor, type Role } from "./roles.ts";
import { TenantsPolicy } from "./tenants/policies.ts";

/**
 * Properties every policy must have, checked over every input rather than over
 * a few examples. The input space is small — three roles, an author who is or
 * is not the caller, one to three owners — so it is enumerated in full: no
 * sampling, no seed, and nothing left for a generator to miss.
 */

// The order is stated here, not borrowed from roles.ts: the test is the second
// opinion on that ranking, so it may not take the ranking from the code under test.
const ascending = ["member", "admin", "owner"] as const satisfies ReadonlyArray<Role>;

const self = 1;
const other = 2;

const actor = (role: Role): Actor => ({ userId: self, role });

/** Every rule that reads the caller, with each of its parameters fixed in turn. */
const rules: ReadonlyArray<readonly [string, (actor: Actor) => boolean]> = [
  ["ContactsPolicy.canView", ContactsPolicy.canView],
  ["ContactsPolicy.canCreate", ContactsPolicy.canCreate],
  ["ContactsPolicy.canDelete", ContactsPolicy.canDelete],
  ["ContactsPolicy.canImport", ContactsPolicy.canImport],
  ["ContactNotesPolicy.canView", ContactNotesPolicy.canView],
  ["ContactNotesPolicy.canCreate", ContactNotesPolicy.canCreate],
  ...[self, other].flatMap((authorId) => [
    [
      `ContactNotesPolicy.canEdit(author ${authorId})`,
      ContactNotesPolicy.canEdit({ authorId }),
    ] as const,
    [
      `ContactNotesPolicy.canDelete(author ${authorId})`,
      ContactNotesPolicy.canDelete({ authorId }),
    ] as const,
  ]),
  ["TenantsPolicy.canListMembers", TenantsPolicy.canListMembers],
  ["TenantsPolicy.canDelete", TenantsPolicy.canDelete],
  ["TenantsPolicy.canChangeRole", TenantsPolicy.canChangeRole],
  ...roles.map(
    (role) => [`TenantsPolicy.canAddMember(${role})`, TenantsPolicy.canAddMember(role)] as const,
  ),
  ...[self, other].flatMap((target) =>
    roles.map(
      (targetRole) =>
        [
          `TenantsPolicy.canRemoveMember(${target}, ${targetRole})`,
          TenantsPolicy.canRemoveMember(target, targetRole),
        ] as const,
    ),
  ),
];

const promotions = ascending.flatMap((lower, index) =>
  ascending.slice(index + 1).map((higher) => ({ lower, higher })),
);

const ownerCounts = [1, 2, 3];

describe("every policy", () => {
  // A promotion never takes a permission away. If it did, an admin could do
  // something an owner cannot, and "make them an owner" would stop being the
  // fix for "they are not allowed to".
  it.each(rules.flatMap(([name, rule]) => promotions.map((step) => ({ name, rule, ...step }))))(
    "$name: what $lower may, $higher may too",
    ({ rule, lower, higher }) => {
      assert.isTrue(!rule(actor(lower)) || rule(actor(higher)));
    },
  );
});

// Refusing exactly the changes that would leave no owner — not one more. A
// rule that also refused some safe change would pass a "never orphans" test.
describe("the owner invariants", () => {
  it.each(
    roles.flatMap((targetRole) =>
      roles.flatMap((nextRole) =>
        ownerCounts.map((ownerCount) => ({ targetRole, nextRole, ownerCount })),
      ),
    ),
  )(
    "$targetRole → $nextRole with $ownerCount owner(s) is allowed exactly when an owner remains",
    ({ targetRole, nextRole, ownerCount }) => {
      const loses = targetRole === "owner" && nextRole !== "owner" ? 1 : 0;

      assert.strictEqual(
        TenantsPolicy.keepsAnOwnerAfterRoleChange(targetRole, nextRole, ownerCount),
        ownerCount - loses >= 1,
      );
    },
  );

  it.each(
    roles.flatMap((targetRole) => ownerCounts.map((ownerCount) => ({ targetRole, ownerCount }))),
  )(
    "removing $targetRole with $ownerCount owner(s) is allowed exactly when an owner remains",
    ({ targetRole, ownerCount }) => {
      const loses = targetRole === "owner" ? 1 : 0;

      assert.strictEqual(
        TenantsPolicy.keepsAnOwnerAfterRemoval(targetRole, ownerCount),
        ownerCount - loses >= 1,
      );
    },
  );
});
