import { isSettled } from "@repo/contracts/contacts/models";
import { queryOptions } from "@tanstack/react-query";
import { getContacts, getImport, getImports, getNotes } from "./functions";

/**
 * Keys for the contacts context, hierarchical like the tenants ones: a write
 * invalidates `all(tenantId)` and every page of that tenant refetches, without
 * the mutation having to know which page is on screen.
 */
export const contactKeys = {
  all: (tenantId: string) => ["tenants", tenantId, "contacts"] as const,
  page: (tenantId: string, page: number) => [...contactKeys.all(tenantId), "page", page] as const,
} as const;

export const contactsQueryOptions = (tenantId: string, page: number) =>
  queryOptions({
    queryKey: contactKeys.page(tenantId, page),
    queryFn: () => getContacts({ data: { tenantId, page } }),
  });

export type ContactsData = Awaited<ReturnType<typeof getContacts>>;

export const noteKeys = {
  all: (tenantId: string, contactId: number) =>
    [...contactKeys.all(tenantId), contactId, "notes"] as const,
} as const;

/** Fetched when a contact's notes are opened, not with the page. */
export const notesQueryOptions = (tenantId: string, contactId: number) =>
  queryOptions({
    queryKey: noteKeys.all(tenantId, contactId),
    queryFn: () => getNotes({ data: { tenantId, contactId } }),
  });

export const importKeys = {
  all: (tenantId: string) => [...contactKeys.all(tenantId), "imports"] as const,
  detail: (tenantId: string, importId: number) => [...importKeys.all(tenantId), importId] as const,
} as const;

export const importsQueryOptions = (tenantId: string) =>
  queryOptions({
    queryKey: importKeys.all(tenantId),
    queryFn: () => getImports({ data: { tenantId } }),
    // an import's progress is the one thing here that changes on its own
    staleTime: 0,
  });

/**
 * The import being watched. It polls itself while there is something to see and
 * stops the moment the import settles — the API says when it is done, so the
 * console never has to guess at an interval, and a finished import costs
 * nothing to leave on screen.
 */
export const importQueryOptions = (tenantId: string, importId: number) =>
  queryOptions({
    queryKey: importKeys.detail(tenantId, importId),
    queryFn: () => getImport({ data: { tenantId, importId } }),
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data && isSettled(query.state.data.status) ? false : 1000,
  });

export type ImportData = Awaited<ReturnType<typeof getImport>>;
