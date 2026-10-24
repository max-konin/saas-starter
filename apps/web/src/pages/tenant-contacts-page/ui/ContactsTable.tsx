import { EmptyState, Table } from "@chakra-ui/react";
import type { Contact } from "@repo/contracts/contacts/models";
import { ContactsPolicy } from "@repo/policies/contacts/policies";
import type { Actor } from "@repo/policies/roles";
import { ContactRow } from "./ContactRow";

export type ContactsTableProps = {
  readonly contacts: ReadonlyArray<Contact>;
  readonly viewer: Actor;
  /** A mutation is in flight: every control holds still until it lands. */
  readonly pending: boolean;
  readonly onRemove: (contactId: number) => void;
  readonly onOpenNotes: (contact: Contact) => void;
};

export function ContactsTable({
  contacts,
  viewer,
  pending,
  onRemove,
  onOpenNotes,
}: ContactsTableProps) {
  // the same predicate the API enforces; here it only decides what to offer
  const canRemove = ContactsPolicy.canDelete(viewer) && !pending;

  if (contacts.length === 0) {
    return (
      <EmptyState.Root>
        <EmptyState.Content>
          <EmptyState.Title>No contacts yet</EmptyState.Title>
          <EmptyState.Description>
            Add one below, or import a CSV to fill the list in one go.
          </EmptyState.Description>
        </EmptyState.Content>
      </EmptyState.Root>
    );
  }

  return (
    <Table.Root size="md">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeader>Contact</Table.ColumnHeader>
          <Table.ColumnHeader>Company</Table.ColumnHeader>
          <Table.ColumnHeader>Added</Table.ColumnHeader>
          <Table.ColumnHeader textAlign="end">Actions</Table.ColumnHeader>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {contacts.map((contact) => (
          <ContactRow
            key={contact.id}
            contact={contact}
            canRemove={canRemove}
            onRemove={() => onRemove(contact.id)}
            onOpenNotes={() => onOpenNotes(contact)}
          />
        ))}
      </Table.Body>
    </Table.Root>
  );
}
