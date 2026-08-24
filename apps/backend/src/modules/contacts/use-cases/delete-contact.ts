import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { ContactsPolicy } from "@repo/policies/contacts/policies";
import { Effect } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { ContactNotFound } from "../errors.ts";
import * as ContactMutations from "../models/mutations.ts";

/**
 * The delete is scoped by tenant, so a contact id belonging to somebody else is
 * a 404 here — the caller learns nothing about whether it exists elsewhere.
 */
export const deleteContact = Effect.fn("contacts.deleteContact")(function* (contactId: number) {
  yield* Effect.annotateCurrentSpan({ "contact.id": contactId });

  yield* authorize(ContactsPolicy.canDelete);

  const { tenant } = yield* AuthContext;

  const deleted = yield* ContactMutations.deleteContact(tenant.id, contactId);

  if (!deleted) {
    return yield* new ContactNotFound();
  }

  yield* Effect.logInfo("contact deleted", { contactId });
});
