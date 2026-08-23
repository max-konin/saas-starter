import type { QueryClient } from "@tanstack/react-query";
import { tenantsQueryOptions } from "../../modules/tenants/queries";

/**
 * The loader primes the cache rather than returning data: the page is rendered
 * on the server with the list already fetched, and the component reads it from
 * the same cache the mutations write to.
 */
export const loadTenants = ({ context }: { context: { queryClient: QueryClient } }) =>
  context.queryClient.ensureQueryData(tenantsQueryOptions());
