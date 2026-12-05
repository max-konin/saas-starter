import { afterAll, assert, describe, it } from "@effect/vitest";
import {
  ContactNoteInput,
  CreateContactInput,
  StartImportInput,
} from "@repo/contracts/contacts/inputs";
import type { ContactImport, ContactNote, ContactsPage } from "@repo/contracts/contacts/models";
import { Effect, Schema } from "effect";
import { fixtures } from "../../../shared/db/fixtures.ts";
import { useDatabase } from "../../../test/db.ts";
import { makeWebHandler } from "../../../test/http.ts";

const { contactNotes, contacts, tenants, users } = fixtures;

const encodeCreateContactInput = Schema.encodeSync(Schema.fromJsonString(CreateContactInput));

const encodeContactNoteInput = Schema.encodeSync(Schema.fromJsonString(ContactNoteInput));

const encodeStartImportInput = Schema.encodeSync(Schema.fromJsonString(StartImportInput));

const authHeaders = (user: { id: number }, tenant: { id: number }) => ({
  "x-user-id": String(user.id),
  "x-tenant-id": String(tenant.id),
});

const editNoteRequest = (user: { id: number }) => ({
  method: "PATCH",
  headers: { ...authHeaders(user, tenants.acme), "content-type": "application/json" },
  body: encodeContactNoteInput({ body: "Renewal moved to April." }),
});

useDatabase();

describe("contacts module", () => {
  const { handler, dispose } = makeWebHandler();

  afterAll(() => dispose());

  const request = (input: string, init?: RequestInit) =>
    Effect.promise(() => handler(new Request(input, init)));

  it.effect("GET /contacts without auth headers responds with 401", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contacts");

      assert.strictEqual(response.status, 401);
    }),
  );

  it.effect("GET /contacts as a non-member responds with 403", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contacts", {
        headers: authHeaders(users.dave, tenants.acme),
      });

      assert.strictEqual(response.status, 403);
    }),
  );

  it.effect("GET /contacts returns the first page by default", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contacts", {
        headers: authHeaders(users.carol, tenants.acme),
      });
      const body = yield* Effect.promise(() => response.json() as Promise<ContactsPage>);

      assert.strictEqual(response.status, 200);
      assert.strictEqual(body.page, 1);
      assert.strictEqual(body.total, 3);
      assert.sameMembers(
        body.items.map((contact) => contact.email),
        [contacts.ada.email, contacts.grace.email, contacts.alan.email],
      );
    }),
  );

  it.effect("GET /contacts?page=2 pages through the tenant's contacts", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contacts?page=2", {
        headers: authHeaders(users.carol, tenants.acme),
      });
      const body = yield* Effect.promise(() => response.json() as Promise<ContactsPage>);

      assert.strictEqual(response.status, 200);
      assert.strictEqual(body.page, 2);
      // one page of 25 holds all three fixtures, so the second one is empty
      assert.lengthOf(body.items, 0);
      assert.strictEqual(body.total, 3);
    }),
  );

  it.effect("GET /contacts with a malformed page responds with 400", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contacts?page=nonsense", {
        headers: authHeaders(users.carol, tenants.acme),
      });

      assert.strictEqual(response.status, 400);
    }),
  );

  it.effect("POST /contacts creates a contact, a duplicate responds with 409", () =>
    Effect.gen(function* () {
      const headers = {
        ...authHeaders(users.carol, tenants.acme),
        "content-type": "application/json",
      };
      const body = encodeCreateContactInput({
        email: "new@contact.dev",
        firstName: "New",
        lastName: "Contact",
      });

      const created = yield* request("http://localhost/contacts", {
        method: "POST",
        headers,
        body,
      });

      assert.strictEqual(created.status, 201);

      const duplicate = yield* request("http://localhost/contacts", {
        method: "POST",
        headers,
        body,
      });

      assert.strictEqual(duplicate.status, 409);
    }),
  );

  it.effect("POST /contacts with an invalid address responds with 400", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contacts", {
        method: "POST",
        headers: {
          ...authHeaders(users.carol, tenants.acme),
          "content-type": "application/json",
        },
        body: `{"email":"not-an-address","firstName":"New","lastName":"Contact"}`,
      });

      assert.strictEqual(response.status, 400);
    }),
  );

  it.effect("DELETE /contacts/:contactId as a member responds with 403", () =>
    Effect.gen(function* () {
      const response = yield* request(`http://localhost/contacts/${contacts.ada.id}`, {
        method: "DELETE",
        headers: authHeaders(users.carol, tenants.acme),
      });

      assert.strictEqual(response.status, 403);
    }),
  );

  it.effect("DELETE /contacts/:contactId as an admin removes it, then responds with 404", () =>
    Effect.gen(function* () {
      const headers = authHeaders(users.bob, tenants.acme);

      const removed = yield* request(`http://localhost/contacts/${contacts.ada.id}`, {
        method: "DELETE",
        headers,
      });

      assert.strictEqual(removed.status, 204);

      const missing = yield* request(`http://localhost/contacts/${contacts.ada.id}`, {
        method: "DELETE",
        headers,
      });

      assert.strictEqual(missing.status, 404);
    }),
  );

  it.effect("POST /contact-imports queues an import and reports it as pending", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contact-imports", {
        method: "POST",
        headers: {
          ...authHeaders(users.bob, tenants.acme),
          "content-type": "application/json",
        },
        body: encodeStartImportInput({
          csv: "email,firstName,lastName\nbarbara@liskov.dev,Barbara,Liskov",
        }),
      });
      const body = yield* Effect.promise(() => response.json() as Promise<ContactImport>);

      assert.strictEqual(response.status, 201);
      assert.strictEqual(body.status, "pending");
      assert.strictEqual(body.processedRows, 0);
      // the file is worker input, and does not come back out
      assert.notProperty(body, "csv");
    }),
  );

  it.effect("POST /contact-imports as a member responds with 403", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contact-imports", {
        method: "POST",
        headers: {
          ...authHeaders(users.carol, tenants.acme),
          "content-type": "application/json",
        },
        body: encodeStartImportInput({ csv: "email\nbarbara@liskov.dev" }),
      });

      assert.strictEqual(response.status, 403);
    }),
  );

  it.effect("POST /contact-imports with an unusable file responds with 400", () =>
    Effect.gen(function* () {
      const response = yield* request("http://localhost/contact-imports", {
        method: "POST",
        headers: {
          ...authHeaders(users.bob, tenants.acme),
          "content-type": "application/json",
        },
        body: encodeStartImportInput({ csv: "name,company\nAda,Engines" }),
      });

      assert.strictEqual(response.status, 400);
    }),
  );

  it.effect("GET /contact-imports/:importId reports progress, and hides other tenants", () =>
    Effect.gen(function* () {
      const started = yield* request("http://localhost/contact-imports", {
        method: "POST",
        headers: {
          ...authHeaders(users.bob, tenants.acme),
          "content-type": "application/json",
        },
        body: encodeStartImportInput({ csv: "email,firstName,lastName\nada@new.dev,Ada,Lovelace" }),
      });
      const created = yield* Effect.promise(() => started.json() as Promise<ContactImport>);

      const polled = yield* request(`http://localhost/contact-imports/${created.id}`, {
        headers: authHeaders(users.carol, tenants.acme),
      });
      const body = yield* Effect.promise(() => polled.json() as Promise<ContactImport>);

      assert.strictEqual(polled.status, 200);
      assert.strictEqual(body.id, created.id);
      // any member may watch an import, even one they could not have started
      assert.deepStrictEqual(body.errors, []);

      const foreign = yield* request(`http://localhost/contact-imports/${created.id}`, {
        headers: authHeaders(users.eve, tenants.globex),
      });

      assert.strictEqual(foreign.status, 404);
    }),
  );

  it.effect("GET /contact-imports lists the tenant's imports, newest first", () =>
    Effect.gen(function* () {
      const headers = {
        ...authHeaders(users.bob, tenants.acme),
        "content-type": "application/json",
      };

      for (const email of ["first@new.dev", "second@new.dev"]) {
        yield* request("http://localhost/contact-imports", {
          method: "POST",
          headers,
          body: encodeStartImportInput({ csv: `email,firstName,lastName\n${email},New,Contact` }),
        });
      }

      const response = yield* request("http://localhost/contact-imports", { headers });
      const body = yield* Effect.promise(
        () => response.json() as Promise<ReadonlyArray<ContactImport>>,
      );

      assert.strictEqual(response.status, 200);
      assert.lengthOf(body, 2);
      assert.isAbove(body[0]?.id ?? 0, body[1]?.id ?? 0);
    }),
  );

  it.effect("a contact cannot be deleted from another tenant", () =>
    Effect.gen(function* () {
      const response = yield* request(`http://localhost/contacts/${contacts.ada.id}`, {
        method: "DELETE",
        headers: authHeaders(users.eve, tenants.globex),
      });

      assert.strictEqual(response.status, 404);
    }),
  );

  it.effect("GET /contacts/:contactId/notes lists the contact's notes", () =>
    Effect.gen(function* () {
      const response = yield* request(`http://localhost/contacts/${contacts.ada.id}/notes`, {
        headers: authHeaders(users.carol, tenants.acme),
      });
      const body = yield* Effect.promise(
        () => response.json() as Promise<ReadonlyArray<ContactNote>>,
      );

      assert.strictEqual(response.status, 200);
      assert.lengthOf(body, 2);
    }),
  );

  it.effect("POST /contacts/:contactId/notes adds a note, 404 for an unknown contact", () =>
    Effect.gen(function* () {
      const init = {
        method: "POST",
        headers: {
          ...authHeaders(users.carol, tenants.acme),
          "content-type": "application/json",
        },
        body: encodeContactNoteInput({ body: "Call back on Friday." }),
      };

      const created = yield* request(`http://localhost/contacts/${contacts.grace.id}/notes`, init);
      const unknown = yield* request(
        `http://localhost/contacts/${contacts.adaAtGlobex.id}/notes`,
        init,
      );

      assert.strictEqual(created.status, 201);
      assert.strictEqual(unknown.status, 404);
    }),
  );

  it.effect("PATCH a note: 403 for another member, 200 for its author", () =>
    Effect.gen(function* () {
      const url = `http://localhost/contacts/${contacts.ada.id}/notes/${contactNotes.bobOnAda.id}`;

      const refused = yield* request(url, editNoteRequest(users.carol));
      const edited = yield* request(url, editNoteRequest(users.bob));

      assert.strictEqual(refused.status, 403);
      assert.strictEqual(edited.status, 200);
    }),
  );

  it.effect("PATCH a note with a blank body responds with 400", () =>
    Effect.gen(function* () {
      const response = yield* request(
        `http://localhost/contacts/${contacts.ada.id}/notes/${contactNotes.carolOnAda.id}`,
        {
          method: "PATCH",
          headers: {
            ...authHeaders(users.carol, tenants.acme),
            "content-type": "application/json",
          },
          body: `{"body":"   "}`,
        },
      );

      assert.strictEqual(response.status, 400);
    }),
  );

  it.effect("DELETE a member's note as an admin responds with 204", () =>
    Effect.gen(function* () {
      const response = yield* request(
        `http://localhost/contacts/${contacts.ada.id}/notes/${contactNotes.carolOnAda.id}`,
        { method: "DELETE", headers: authHeaders(users.bob, tenants.acme) },
      );

      assert.strictEqual(response.status, 204);
    }),
  );
});
