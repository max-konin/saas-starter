import { Badge, Link as ChakraLink, EmptyState, Table } from "@chakra-ui/react";
import type { Tenant } from "@repo/contracts/tenants/models";
import { Link } from "@tanstack/react-router";

export function TenantsTable({ tenants }: { tenants: ReadonlyArray<Tenant> }) {
  if (tenants.length === 0) {
    return (
      <EmptyState.Root>
        <EmptyState.Content>
          <EmptyState.Title>No tenants yet</EmptyState.Title>
          <EmptyState.Description>
            Run <code>bun run db:seed</code> in apps/backend to load the fixtures.
          </EmptyState.Description>
        </EmptyState.Content>
      </EmptyState.Root>
    );
  }

  return (
    <Table.Root size="md" interactive>
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeader>Name</Table.ColumnHeader>
          <Table.ColumnHeader>Slug</Table.ColumnHeader>
          <Table.ColumnHeader>Created</Table.ColumnHeader>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {tenants.map((tenant) => (
          <Table.Row key={tenant.id}>
            <Table.Cell>
              <ChakraLink asChild colorPalette="brand" fontWeight="medium">
                <Link to="/tenants/$tenantId" params={{ tenantId: String(tenant.id) }}>
                  {tenant.name}
                </Link>
              </ChakraLink>
            </Table.Cell>
            <Table.Cell>
              <Badge variant="surface" fontFamily="mono">
                {tenant.slug}
              </Badge>
            </Table.Cell>
            <Table.Cell color="fg.muted" fontFamily="mono" fontSize="sm">
              {tenant.createdAt.toISOString().slice(0, 10)}
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  );
}
