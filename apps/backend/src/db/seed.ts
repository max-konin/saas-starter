import { sql } from "drizzle-orm";
import { Effect } from "effect";
import { contactNotes, contacts } from "../modules/contacts/models/schema.ts";
import { memberships, tenants } from "../modules/tenants/models/schema.ts";
import { users } from "../modules/users/models/schema.ts";
import { Db } from "../shared/db/Db.ts";
import { fixtures } from "./fixtures.ts";

/**
 * Replaces the contents of every table with the fixture set. Used by the test
 * harness before every test and by `bun run db:seed` for development, so what
 * you click through locally is what the tests assert against.
 *
 * Destructive by design: it truncates first, and identity sequences restart.
 */
export const seedDatabase = Effect.gen(function* () {
  const db = yield* Db;

  yield* db
    .use((client) =>
      client.execute(
        sql`TRUNCATE TABLE jobs, contact_imports, contact_notes, contacts, memberships, tenants, users RESTART IDENTITY CASCADE`,
      ),
    )
    .pipe(Effect.asVoid);

  yield* db
    .use((client) =>
      client.insert(users).overridingSystemValue().values(Object.values(fixtures.users)),
    )
    .pipe(Effect.asVoid);
  yield* db
    .use((client) =>
      client.insert(tenants).overridingSystemValue().values(Object.values(fixtures.tenants)),
    )
    .pipe(Effect.asVoid);
  yield* db
    .use((client) =>
      client
        .insert(memberships)
        .overridingSystemValue()
        .values(Object.values(fixtures.memberships)),
    )
    .pipe(Effect.asVoid);
  yield* db
    .use((client) =>
      client.insert(contacts).overridingSystemValue().values(Object.values(fixtures.contacts)),
    )
    .pipe(Effect.asVoid);
  yield* db
    .use((client) =>
      client
        .insert(contactNotes)
        .overridingSystemValue()
        .values(Object.values(fixtures.contactNotes)),
    )
    .pipe(Effect.asVoid);
});
