import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { ContactNotesPolicy } from "@repo/policies/contacts/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { ContactNotFound } from "../errors.ts";
import { findContact, listContactNotes } from "../models/queries.ts";

export const listNotes = Effect.fn("contacts.listNotes")(function* (contactId: number) {
  yield* Effect.annotateCurrentSpan({ "contact.id": contactId });

  yield* authorize(ContactNotesPolicy.canView);

  const { tenant } = yield* AuthContext;

  // an empty list would not tell "no notes" from "not your contact"
  const contact = yield* findContact(tenant.id, contactId);

  if (Option.isNone(contact)) {
    return yield* new ContactNotFound();
  }

  return yield* listContactNotes(tenant.id, contactId);
});
