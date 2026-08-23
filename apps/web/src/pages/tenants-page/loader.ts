import { listTenants } from "../../modules/tenants/functions";

/**
 * The route owns the `loader` option; what it calls lives here, with the page.
 * The RPC itself stays in `modules/tenants` — it belongs to the context, not to
 * this page, and the next page that needs the tenant list will call the same one.
 */
export const loadTenants = () => listTenants();
