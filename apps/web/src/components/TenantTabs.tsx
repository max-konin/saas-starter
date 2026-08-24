import { HStack } from "@chakra-ui/react";
import { NavLink } from "./NavLink";

export type TenantTabsProps = {
  readonly tenantId: string;
};

/** Navigation between the pages of one tenant. Active state comes from the router. */
export function TenantTabs({ tenantId }: TenantTabsProps) {
  return (
    <HStack gap="1" mt="6">
      <NavLink to="/tenants/$tenantId" params={{ tenantId }}>
        Members
      </NavLink>
      <NavLink to="/tenants/$tenantId/contacts" params={{ tenantId }}>
        Contacts
      </NavLink>
    </HStack>
  );
}
