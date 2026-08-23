import { Schema } from "effect";
import type { tenants } from "./schema.ts";

export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;

export const CreateTenantInput = Schema.Struct({
  name: Schema.NonEmptyString,
  slug: Schema.NonEmptyString,
});

export type CreateTenantInput = typeof CreateTenantInput.Type;
