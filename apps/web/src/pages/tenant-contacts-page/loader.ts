import type { QueryClient } from "@tanstack/react-query";
import { contactsQueryOptions } from "../../modules/contacts/queries";
import { membersQueryOptions } from "../../modules/tenants/queries";

/**
 * Two queries are primed, not one. The page needs the caller's own role to
 * decide what to offer — deleting and importing are admin work — and the member
 * list is where that role is stated today, the same place the members page
 * reads it from. When the API grows a `/me` endpoint this second call is what
 * it replaces.
 */
export const loadContacts = ({
  params,
  deps,
  context,
}: {
  params: { tenantId: string };
  deps: { page: number };
  context: { queryClient: QueryClient };
}) =>
  Promise.all([
    context.queryClient.ensureQueryData(contactsQueryOptions(params.tenantId, deps.page)),
    context.queryClient.ensureQueryData(membersQueryOptions(params.tenantId)),
  ]);
