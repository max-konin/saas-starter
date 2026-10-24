import { Api } from "@repo/contracts/api";
import { HttpApiBuilder } from "effect/unstable/httpapi";
import { addNote } from "../use-cases/add-note.ts";
import { createContact } from "../use-cases/create-contact.ts";
import { deleteContact } from "../use-cases/delete-contact.ts";
import { deleteNote } from "../use-cases/delete-note.ts";
import { editNote } from "../use-cases/edit-note.ts";
import { getImport, listRecentImports } from "../use-cases/list-imports.ts";
import { listContacts } from "../use-cases/list-contacts.ts";
import { listNotes } from "../use-cases/list-notes.ts";
import { startImport } from "../use-cases/start-import.ts";
import { toContractErrors } from "./errors.ts";

/**
 * Implementations of the contacts endpoints. Paths, methods, payloads and
 * statuses all come from the contract; what is left here is one call per
 * endpoint into the use-case that owns the decision.
 */
export const ContactsApiLive = HttpApiBuilder.group(Api, "contacts", (handlers) =>
  handlers
    .handle("list", ({ query }) => listContacts(query.page ?? 1).pipe(toContractErrors))
    .handle("create", ({ payload }) => createContact(payload).pipe(toContractErrors))
    .handle("delete", ({ params }) => deleteContact(params.contactId).pipe(toContractErrors))
    .handle("startImport", ({ payload }) => startImport(payload).pipe(toContractErrors))
    .handle("listImports", () => listRecentImports.pipe(toContractErrors))
    .handle("getImport", ({ params }) => getImport(params.importId).pipe(toContractErrors))
    .handle("listNotes", ({ params }) => listNotes(params.contactId).pipe(toContractErrors))
    .handle("addNote", ({ params, payload }) =>
      addNote(params.contactId, payload.body).pipe(toContractErrors),
    )
    .handle("editNote", ({ params, payload }) =>
      editNote(params.contactId, params.noteId, payload.body).pipe(toContractErrors),
    )
    .handle("deleteNote", ({ params }) =>
      deleteNote(params.contactId, params.noteId).pipe(toContractErrors),
    ),
);
