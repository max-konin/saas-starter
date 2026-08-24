import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { DbLive } from "../../../shared/db/Db.ts";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { asMember } from "../../../test/auth.ts";
import { useDatabase } from "../../../test/db.ts";
import { contactsPageSize, listContacts } from "./list-contacts.ts";

const { memberships } = fixtures;

useDatabase();

describe("list-contacts use-case", () => {
  it.effect("returns the caller's tenant page with its size stated", () =>
    Effect.gen(function* () {
      const page = yield* Effect.provide(listContacts(1), asMember(memberships.carolMemberAtAcme));

      assert.strictEqual(page.total, 3);
      assert.strictEqual(page.page, 1);
      assert.strictEqual(page.pageSize, contactsPageSize);
      assert.lengthOf(page.items, 3);
    }).pipe(Effect.provide(DbLive)),
  );

  it.effect("scopes the page to the caller's tenant", () =>
    Effect.gen(function* () {
      const page = yield* Effect.provide(listContacts(1), asMember(memberships.eveOwnsGlobex));

      assert.strictEqual(page.total, 1);
    }).pipe(Effect.provide(DbLive)),
  );
});
