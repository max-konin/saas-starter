import { Card } from "@chakra-ui/react";
import { getRouteApi } from "@tanstack/react-router";
import { PageHeader } from "../../components/PageHeader";
import { TenantsTable } from "./ui/TenantsTable";

// The page cannot import `Route` from the route file — that file imports this
// one. `getRouteApi` reads the same route by id, with the same types.
const route = getRouteApi("/");

export function TenantsPage() {
  const tenants = route.useLoaderData();

  return (
    <>
      <PageHeader
        title="Tenants"
        description="Every workspace on this deployment. Open one to manage its members."
      />

      <Card.Root mt="8">
        <TenantsTable tenants={tenants} />
      </Card.Root>
    </>
  );
}
