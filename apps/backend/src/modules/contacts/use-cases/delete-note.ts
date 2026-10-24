import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { ContactNotesPolicy } from "@repo/policies/contacts/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { NoteNotFound } from "../errors.ts";
import * as ContactMutations from "../models/mutations.ts";
import { findNote } from "../models/queries.ts";

/** Like the edit, decided by the note's author as well as the caller's role. */
export const deleteNote = Effect.fn("contacts.deleteNote")(function* (
  contactId: number,
  noteId: number,
) {
  yield* Effect.annotateCurrentSpan({ "contact.id": contactId, "note.id": noteId });

  const { tenant } = yield* AuthContext;

  const note = yield* findNote(tenant.id, contactId, noteId);

  if (Option.isNone(note)) {
    return yield* new NoteNotFound();
  }

  yield* authorize(ContactNotesPolicy.canDelete(note.value));

  const deleted = yield* ContactMutations.deleteNote(tenant.id, noteId);

  if (!deleted) {
    return yield* new NoteNotFound();
  }

  yield* Effect.logInfo("note deleted", { contactId, noteId });
});
