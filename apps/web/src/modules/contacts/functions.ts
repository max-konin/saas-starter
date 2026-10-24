import { ApiClient } from "@repo/api-client/ApiClient";
import {
  ContactNoteInput,
  CreateContactInput,
  StartImportInput,
} from "@repo/contracts/contacts/inputs";
import { Id, IdFromString } from "@repo/contracts/ids";
import { createServerFn } from "@tanstack/react-start";
import { Effect, Schema } from "effect";
import { runBackend } from "../../shared/backend/run.server";
import { validator } from "../../shared/validator";

/**
 * The RPC boundary for contacts — the same shape as the tenants one: handlers
 * run only on the server, each validates its own input with the contract's own
 * schemas, and authorization is left to the API rather than repeated here.
 */

const ContactsPageInput = Schema.Struct({
  tenantId: IdFromString,
  page: Id,
});

// the contract's input plus the tenant this call acts in, which travels as a
// header rather than as part of the payload
const CreateContactData = Schema.Struct({
  tenantId: IdFromString,
  ...CreateContactInput.fields,
});

const ContactInput = Schema.Struct({
  tenantId: IdFromString,
  contactId: Id,
});

const StartImportData = Schema.Struct({
  tenantId: IdFromString,
  ...StartImportInput.fields,
});

const AddNoteData = Schema.Struct({
  tenantId: IdFromString,
  contactId: Id,
  ...ContactNoteInput.fields,
});

const NoteInput = Schema.Struct({
  tenantId: IdFromString,
  contactId: Id,
  noteId: Id,
});

const EditNoteData = Schema.Struct({
  ...NoteInput.fields,
  ...ContactNoteInput.fields,
});

const ImportInput = Schema.Struct({
  tenantId: IdFromString,
  importId: Id,
});

export const getContacts = createServerFn({ method: "GET" })
  .validator(validator(ContactsPageInput))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.list({ query: { page: data.page } });
      }),
      { name: "contacts.list", tenantId: data.tenantId },
    ),
  );

export const createContact = createServerFn({ method: "POST" })
  .validator(validator(CreateContactData))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.create({
          payload: {
            email: data.email,
            firstName: data.firstName,
            lastName: data.lastName,
            company: data.company,
          },
        });
      }),
      { name: "contacts.create", tenantId: data.tenantId },
    ),
  );

export const deleteContact = createServerFn({ method: "POST" })
  .validator(validator(ContactInput))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.delete({ params: { contactId: data.contactId } });
      }),
      { name: "contacts.delete", tenantId: data.tenantId },
    ),
  );

/**
 * Hands the file's text to the API, which queues it. What comes back is an
 * import to watch, not a result — `getImport` below is where the answer arrives.
 */
export const startImport = createServerFn({ method: "POST" })
  .validator(validator(StartImportData))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.startImport({ payload: { csv: data.csv } });
      }),
      { name: "contacts.startImport", tenantId: data.tenantId },
    ),
  );

export const getImports = createServerFn({ method: "GET" })
  .validator(validator(Schema.Struct({ tenantId: IdFromString })))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.listImports();
      }),
      { name: "contacts.listImports", tenantId: data.tenantId },
    ),
  );

export const getImport = createServerFn({ method: "GET" })
  .validator(validator(ImportInput))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.getImport({ params: { importId: data.importId } });
      }),
      { name: "contacts.getImport", tenantId: data.tenantId },
    ),
  );

export const getNotes = createServerFn({ method: "GET" })
  .validator(validator(ContactInput))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.listNotes({ params: { contactId: data.contactId } });
      }),
      { name: "contacts.listNotes", tenantId: data.tenantId },
    ),
  );

export const addNote = createServerFn({ method: "POST" })
  .validator(validator(AddNoteData))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.addNote({
          params: { contactId: data.contactId },
          payload: { body: data.body },
        });
      }),
      { name: "contacts.addNote", tenantId: data.tenantId },
    ),
  );

export const editNote = createServerFn({ method: "POST" })
  .validator(validator(EditNoteData))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.editNote({
          params: { contactId: data.contactId, noteId: data.noteId },
          payload: { body: data.body },
        });
      }),
      { name: "contacts.editNote", tenantId: data.tenantId },
    ),
  );

export const deleteNote = createServerFn({ method: "POST" })
  .validator(validator(NoteInput))
  .handler(({ data }) =>
    runBackend(
      Effect.gen(function* () {
        const client = yield* ApiClient;

        return yield* client.contacts.deleteNote({
          params: { contactId: data.contactId, noteId: data.noteId },
        });
      }),
      { name: "contacts.deleteNote", tenantId: data.tenantId },
    ),
  );
