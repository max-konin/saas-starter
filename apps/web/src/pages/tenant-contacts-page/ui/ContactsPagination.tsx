import { Button, HStack, Text } from "@chakra-ui/react";
import { Link } from "@tanstack/react-router";

export type ContactsPaginationProps = {
  readonly tenantId: string;
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
};

/**
 * Links rather than buttons: a page is an address, so it can be shared, opened
 * in a new tab and restored by the back button. The router keeps the rest of
 * the search params as it navigates.
 */
export function ContactsPagination({ tenantId, page, pageSize, total }: ContactsPaginationProps) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));

  if (total <= pageSize) {
    return null;
  }

  const params = { tenantId };

  return (
    <HStack justify="space-between" mt="4">
      <Text fontSize="sm" color="fg.muted">
        Page {page} of {lastPage} — {total} contacts
      </Text>

      <HStack gap="2">
        <Button asChild size="xs" variant="outline" disabled={page <= 1}>
          <Link
            to="/tenants/$tenantId/contacts"
            params={params}
            search={{ page: page - 1 }}
            disabled={page <= 1}
          >
            Previous
          </Link>
        </Button>
        <Button asChild size="xs" variant="outline" disabled={page >= lastPage}>
          <Link
            to="/tenants/$tenantId/contacts"
            params={params}
            search={{ page: page + 1 }}
            disabled={page >= lastPage}
          >
            Next
          </Link>
        </Button>
      </HStack>
    </HStack>
  );
}
