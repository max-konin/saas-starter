import { queryOptions } from "@tanstack/react-query";
import { getMembers, listTenants } from "./functions";

/**
 * Query keys for this context, built from one place.
 *
 * They are hierarchical on purpose: invalidating `all` reaches every tenant
 * query, invalidating `members(id)` reaches exactly one list. That prefix
 * relationship is the whole point of a key factory — a mutation states what it
 * changed, not which screens to refresh.
 */
export const tenantKeys = {
  all: ["tenants"] as const,
  list: () => [...tenantKeys.all, "list"] as const,
  detail: (tenantId: string) => [...tenantKeys.all, tenantId] as const,
  members: (tenantId: string) => [...tenantKeys.detail(tenantId), "members"] as const,
} as const;

export const tenantsQueryOptions = () =>
  queryOptions({
    queryKey: tenantKeys.list(),
    queryFn: () => listTenants(),
  });

export const membersQueryOptions = (tenantId: string) =>
  queryOptions({
    queryKey: tenantKeys.members(tenantId),
    queryFn: () => getMembers({ data: { tenantId } }),
  });

export type MembersData = Awaited<ReturnType<typeof getMembers>>;
