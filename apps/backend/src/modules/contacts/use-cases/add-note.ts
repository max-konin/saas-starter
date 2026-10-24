import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { ContactNotesPolicy } from "@repo/policies/contacts/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { ContactNotFound } from "../errors.ts";
import * as ContactMutations from "../models/mutations.ts";
import { findContact } from "../models/queries.ts";

export const addNote = Effect.fn("contacts.addNote")(function* (contactId: number, body: string) {
  yield* Effect.annotateCurrentSpan({ "contact.id": contactId });

  yield* authorize(ContactNotesPolicy.canCreate);

  const { tenant, user } = yield* AuthContext;

  // the foreign key alone would accept a contact of another tenant
  const contact = yield* findContact(tenant.id, contactId);

  if (Option.isNone(contact)) {
    return yield* new ContactNotFound();
  }

  const note = yield* ContactMutations.insertNote({
    tenantId: tenant.id,
    contactId,
    authorId: user.id,
    body,
  });

  yield* Effect.logInfo("note added", { contactId, noteId: note.id });

  return note;
});
