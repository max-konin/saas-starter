import { AuthContext } from "@repo/contracts/auth/AuthContext";
import type { ContactsPage } from "@repo/contracts/contacts/models";
import { ContactsPolicy } from "@repo/policies/contacts/policies";
import { Effect } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { listContactsPage } from "../models/queries.ts";

/**
 * How many contacts one request may return. A server decision rather than a
 * parameter: without it a caller could ask for the entire table in one page.
 */
export const contactsPageSize = 25;

export const listContacts = Effect.fn("contacts.listContacts")(function* (page: number) {
  yield* authorize(ContactsPolicy.canView);

  const { tenant } = yield* AuthContext;

  const { items, total } = yield* listContactsPage(tenant.id, page, contactsPageSize);

  return { items, total, page, pageSize: contactsPageSize } satisfies ContactsPage;
});
