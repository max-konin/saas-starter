import { getMembers } from "../../modules/tenants/functions";

/**
 * The route owns the `loader` option; what it calls lives here, with the page.
 * The RPC itself stays in `modules/tenants` — it belongs to the context, not to
 * this page.
 */
export const loadMembers = ({ params }: { params: { tenantId: string } }) =>
  getMembers({ data: { tenantId: params.tenantId } });
