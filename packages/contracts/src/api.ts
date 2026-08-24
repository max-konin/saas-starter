import { HttpApi } from "effect/unstable/httpapi";
import { ContactsGroup } from "./contacts/api.ts";
import { CurrentTenantGroup, TenantsGroup } from "./tenants/api.ts";

/**
 * The single definition of the HTTP surface. The backend implements it with
 * `HttpApiBuilder`, the console derives a typed client from it with
 * `HttpApiClient`, and neither can drift from the other without a type error.
 */
export const Api = HttpApi.make("saas-starter")
  .add(TenantsGroup)
  .add(CurrentTenantGroup)
  .add(ContactsGroup);

export type Api = typeof Api;
