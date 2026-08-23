import { Card } from "@chakra-ui/react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader } from "../../components/PageHeader";
import { tenantsQueryOptions } from "../../modules/tenants/queries";
import { TenantsTable } from "./ui/TenantsTable";

export function TenantsPage() {
  // The loader already put this in the cache, so this reads rather than fetches
  // — and stays subscribed, so an invalidation elsewhere refreshes the table.
  const { data: tenants } = useSuspenseQuery(tenantsQueryOptions());

  return (
    <>
      <PageHeader
        title="Tenants"
        description="The workspaces you belong to. Open one to manage its members."
      />

      <Card.Root mt="8">
        <TenantsTable tenants={tenants} />
      </Card.Root>
    </>
  );
}
