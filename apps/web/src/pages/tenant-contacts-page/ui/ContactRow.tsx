import { Button, Stack, Table, Text } from "@chakra-ui/react";
import type { Contact } from "@repo/contracts/contacts/models";

export type ContactRowProps = {
  readonly contact: Contact;
  readonly canRemove: boolean;
  readonly onRemove: () => void;
};

export function ContactRow({ contact, canRemove, onRemove }: ContactRowProps) {
  const name = `${contact.firstName} ${contact.lastName}`;

  return (
    <Table.Row>
      <Table.Cell>
        <Stack gap="0.5">
          <Text fontWeight="medium">{name}</Text>
          <Text fontSize="sm" color="fg.muted" fontFamily="mono">
            {contact.email}
          </Text>
        </Stack>
      </Table.Cell>
      <Table.Cell color="fg.muted">{contact.company ?? "—"}</Table.Cell>
      <Table.Cell color="fg.muted" fontFamily="mono" fontSize="sm">
        {contact.createdAt.toISOString().slice(0, 10)}
      </Table.Cell>
      <Table.Cell textAlign="end">
        <Button
          size="xs"
          variant="outline"
          colorPalette="red"
          aria-label={`Delete ${name}`}
          disabled={!canRemove}
          onClick={onRemove}
        >
          Delete
        </Button>
      </Table.Cell>
    </Table.Row>
  );
}
