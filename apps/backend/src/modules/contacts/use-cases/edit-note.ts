import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { ContactNotesPolicy } from "@repo/policies/contacts/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { NoteNotFound } from "../errors.ts";
import * as ContactMutations from "../models/mutations.ts";
import { findNote } from "../models/queries.ts";

/**
 * The decision reads the note, not only the caller: it is loaded first, and
 * its author is what the policy compares the caller with.
 */
export const editNote = Effect.fn("contacts.editNote")(function* (
  contactId: number,
  noteId: number,
  body: string,
) {
  yield* Effect.annotateCurrentSpan({ "contact.id": contactId, "note.id": noteId });

  const { tenant } = yield* AuthContext;

  const note = yield* findNote(tenant.id, contactId, noteId);

  if (Option.isNone(note)) {
    return yield* new NoteNotFound();
  }

  yield* authorize(ContactNotesPolicy.canEdit(note.value));

  const updated = yield* ContactMutations.updateNoteBody(tenant.id, noteId, body);

  if (Option.isNone(updated)) {
    return yield* new NoteNotFound();
  }

  yield* Effect.logInfo("note edited", { contactId, noteId });

  return updated.value;
});
