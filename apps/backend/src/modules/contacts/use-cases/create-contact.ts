import { AuthContext } from "@repo/contracts/auth/AuthContext";
import type { CreateContactInput } from "@repo/contracts/contacts/inputs";
import { ContactsPolicy } from "@repo/policies/contacts/policies";
import { Effect } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { isUniqueViolation } from "../../../shared/db/Db.ts";
import { ContactEmailTaken } from "../errors.ts";
import * as ContactMutations from "../models/mutations.ts";

export const createContact = Effect.fn("contacts.createContact")(function* (
  input: CreateContactInput,
) {
  yield* authorize(ContactsPolicy.canCreate);

  const { tenant } = yield* AuthContext;

  const inserted = ContactMutations.insertContact({
    tenantId: tenant.id,
    email: input.email,
    firstName: input.firstName,
    lastName: input.lastName,
    company: input.company ?? null,
  });

  // The tenant already has this address (23505). Anything else the database
  // reports is infrastructure and stays a DbError.
  const contact = yield* Effect.catchTag(inserted, "DbError", (error) =>
    Effect.fail(isUniqueViolation(error) ? new ContactEmailTaken() : error),
  );

  yield* Effect.annotateCurrentSpan({ "contact.id": contact.id });
  yield* Effect.logInfo("contact created", { contactId: contact.id });

  return contact;
});
