import type { QueryClient } from "@tanstack/react-query";
import { membersQueryOptions } from "../../modules/tenants/queries";

/**
 * The loader primes the cache rather than returning data — see the tenants
 * loader for why. A refusal from the API (403 for a tenant the caller does not
 * belong to, 404 for one that does not exist) rejects here, in the loader,
 * which is what puts it in front of the route's error boundary.
 */
export const loadMembers = ({
  params,
  context,
}: {
  params: { tenantId: string };
  context: { queryClient: QueryClient };
}) => context.queryClient.ensureQueryData(membersQueryOptions(params.tenantId));
