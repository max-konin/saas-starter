import { Alert, Card, Heading } from "@chakra-ui/react";
import type { Contact } from "@repo/contracts/contacts/models";
import { ContactsPolicy } from "@repo/policies/contacts/policies";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { TenantTabs } from "../../components/TenantTabs";
import { contactsQueryOptions } from "../../modules/contacts/queries";
import { membersQueryOptions } from "../../modules/tenants/queries";
import { AddContactForm } from "./ui/AddContactForm";
import { ContactNotesDrawer } from "./ui/ContactNotesDrawer";
import { ContactsPagination } from "./ui/ContactsPagination";
import { ContactsTable } from "./ui/ContactsTable";
import { ImportPanel } from "./ui/ImportPanel";
import { useContactImport } from "./useContactImport";
import { useContactMutations } from "./useContactMutations";

const route = getRouteApi("/tenants/$tenantId_/contacts");

export function ContactsPage() {
  const { tenantId } = route.useParams();
  const { page } = route.useLoaderDeps();

  // remount per tenant: a mutation's error must not survive navigation into
  // another tenant
  return <TenantContacts key={tenantId} tenantId={tenantId} page={page} />;
}

function TenantContacts({ tenantId, page }: { tenantId: string; page: number }) {
  // both primed by the loader; reading them here keeps the page subscribed, so
  // a mutation's invalidation refreshes the table without re-running a loader
  const { data } = useSuspenseQuery(contactsQueryOptions(tenantId, page));
  const { data: membership } = useSuspenseQuery(membersQueryOptions(tenantId));
  const mutations = useContactMutations(tenantId);
  const contactImport = useContactImport(tenantId);
  const [notesFor, setNotesFor] = useState<Contact | null>(null);

  return (
    <>
      <PageHeader
        eyebrow="Tenant"
        title="Contacts"
        description="The tenant's address book. Anyone can add one by hand; importing a file is admin work, and runs in the background."
      />

      <TenantTabs tenantId={tenantId} />

      {mutations.error ? (
        <Alert.Root status="error" mt="6">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>The change was not saved</Alert.Title>
            <Alert.Description>{mutations.error}</Alert.Description>
          </Alert.Content>
        </Alert.Root>
      ) : null}

      <Card.Root mt="6">
        <Card.Body>
          <ContactsTable
            contacts={data.items}
            viewer={membership.viewer}
            pending={mutations.pending}
            onRemove={mutations.remove}
            onOpenNotes={setNotesFor}
          />
          <ContactsPagination
            tenantId={tenantId}
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
          />
        </Card.Body>
      </Card.Root>

      <Card.Root mt="6">
        <Card.Header>
          <Heading as="h2" size="sm" textTransform="uppercase" letterSpacing="wide">
            Add a contact
          </Heading>
        </Card.Header>
        <Card.Body>
          <AddContactForm pending={mutations.pending} onSubmit={mutations.create} />
        </Card.Body>
      </Card.Root>

      <Card.Root mt="6">
        <Card.Header>
          <Heading as="h2" size="sm" textTransform="uppercase" letterSpacing="wide">
            Import from a file
          </Heading>
        </Card.Header>
        <Card.Body>
          <ImportPanel
            canImport={ContactsPolicy.canImport(membership.viewer)}
            pending={contactImport.pending}
            record={contactImport.record}
            error={contactImport.error}
            onStart={contactImport.start}
          />
        </Card.Body>
      </Card.Root>

      <ContactNotesDrawer
        tenantId={tenantId}
        contact={notesFor}
        viewer={membership.viewer}
        onClose={() => setNotesFor(null)}
      />
    </>
  );
}
