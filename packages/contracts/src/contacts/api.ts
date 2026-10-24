import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiError,
  HttpApiGroup,
  HttpApiSchema,
} from "effect/unstable/httpapi";
import { AuthMiddleware } from "../auth/middleware.ts";
import {
  ContactNoteInput,
  ContactParams,
  ContactsPageQuery,
  CreateContactInput,
  ImportParams,
  NoteParams,
  StartImportInput,
} from "./inputs.ts";
import { Contact, ContactImport, ContactNote, ContactsPage } from "./models.ts";

/**
 * The tenant's contacts. Like the other tenant-scoped group, no path carries a
 * tenant id — which tenant is being read travels with the request and is
 * decided by the membership lookup, so these endpoints cannot be pointed at
 * another tenant's data.
 *
 * 401 and 403 come from `AuthMiddleware` and are not repeated per endpoint.
 */
export const ContactsGroup = HttpApiGroup.make("contacts")
  .add(
    HttpApiEndpoint.get("list", "/contacts", {
      query: ContactsPageQuery,
      success: ContactsPage,
    }),
    HttpApiEndpoint.post("create", "/contacts", {
      payload: CreateContactInput,
      success: Contact.pipe(HttpApiSchema.status(201)),
      // 409: the tenant already has a contact with that email
      error: HttpApiError.Conflict,
    }),
    HttpApiEndpoint.delete("delete", "/contacts/:contactId", {
      params: ContactParams,
      success: HttpApiSchema.NoContent,
      error: HttpApiError.NotFound,
    }),
    /**
     * Starting an import only queues it: the response says the file was
     * accepted, not that it was processed. Everything after that is reported
     * through `getImport`, which the console polls until the import settles.
     */
    HttpApiEndpoint.post("startImport", "/contact-imports", {
      payload: StartImportInput,
      success: ContactImport.pipe(HttpApiSchema.status(201)),
      // 400: the upload is not a CSV this endpoint can begin at all — an empty
      // file, or a header without an `email` column. Rows that are individually
      // wrong are the worker's business, and are reported per row.
      error: HttpApiError.BadRequest,
    }),
    HttpApiEndpoint.get("listImports", "/contact-imports", {
      success: Schema.Array(ContactImport),
    }),
    HttpApiEndpoint.get("getImport", "/contact-imports/:importId", {
      params: ImportParams,
      success: ContactImport,
      error: HttpApiError.NotFound,
    }),
    /**
     * Notes on one contact, oldest first. 404 when the contact is not the
     * tenant's. Editing and deleting a note is decided by the note itself —
     * its author or an admin — so those two answer 403 to anybody else.
     */
    HttpApiEndpoint.get("listNotes", "/contacts/:contactId/notes", {
      params: ContactParams,
      success: Schema.Array(ContactNote),
      error: HttpApiError.NotFound,
    }),
    HttpApiEndpoint.post("addNote", "/contacts/:contactId/notes", {
      params: ContactParams,
      payload: ContactNoteInput,
      success: ContactNote.pipe(HttpApiSchema.status(201)),
      error: HttpApiError.NotFound,
    }),
    HttpApiEndpoint.patch("editNote", "/contacts/:contactId/notes/:noteId", {
      params: NoteParams,
      payload: ContactNoteInput,
      success: ContactNote,
      error: HttpApiError.NotFound,
    }),
    HttpApiEndpoint.delete("deleteNote", "/contacts/:contactId/notes/:noteId", {
      params: NoteParams,
      success: HttpApiSchema.NoContent,
      error: HttpApiError.NotFound,
    }),
  )
  .middleware(AuthMiddleware);
