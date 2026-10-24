import { Alert, CloseButton, Drawer, Portal, Separator, Stack, Text } from "@chakra-ui/react";
import type { Contact } from "@repo/contracts/contacts/models";
import { ContactNotesPolicy } from "@repo/policies/contacts/policies";
import type { Actor } from "@repo/policies/roles";
import { useQuery } from "@tanstack/react-query";
import { notesQueryOptions } from "../../../modules/contacts/queries";
import { useNoteMutations } from "../useNoteMutations";
import { NoteForm } from "./NoteForm";
import { NoteItem } from "./NoteItem";

export type ContactNotesDrawerProps = {
  readonly tenantId: string;
  /** The contact whose notes are open; null keeps the drawer closed. */
  readonly contact: Contact | null;
  readonly viewer: Actor;
  readonly onClose: () => void;
};

export function ContactNotesDrawer({
  tenantId,
  contact,
  viewer,
  onClose,
}: ContactNotesDrawerProps) {
  const handleOpenChange = (details: { open: boolean }) => {
    if (!details.open) {
      onClose();
    }
  };

  return (
    <Drawer.Root open={contact !== null} onOpenChange={handleOpenChange} size="md">
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content>
            {/* remount per contact: one contact's error must not show on another */}
            {contact ? (
              <ContactNotes
                key={contact.id}
                tenantId={tenantId}
                contact={contact}
                viewer={viewer}
              />
            ) : null}
            <Drawer.CloseTrigger asChild>
              <CloseButton size="sm" />
            </Drawer.CloseTrigger>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}

function ContactNotes({
  tenantId,
  contact,
  viewer,
}: {
  tenantId: string;
  contact: Contact;
  viewer: Actor;
}) {
  const notes = useQuery(notesQueryOptions(tenantId, contact.id));
  const mutations = useNoteMutations(tenantId, contact.id);

  return (
    <>
      <Drawer.Header>
        <Drawer.Title>
          Notes on {contact.firstName} {contact.lastName}
        </Drawer.Title>
      </Drawer.Header>
      <Drawer.Body>
        <Stack gap="5">
          {mutations.error ? (
            <Alert.Root status="error">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>The change was not saved</Alert.Title>
                <Alert.Description>{mutations.error}</Alert.Description>
              </Alert.Content>
            </Alert.Root>
          ) : null}

          {notes.isPending ? <Text color="fg.muted">Loading notes…</Text> : null}
          {notes.isError ? <Text color="fg.error">The notes could not be loaded.</Text> : null}
          {notes.data?.length === 0 ? <Text color="fg.muted">No notes yet.</Text> : null}

          {notes.data?.map((note) => (
            <NoteItem
              key={note.id}
              note={note}
              // the same predicates the API enforces, read against the note itself
              canEdit={ContactNotesPolicy.canEdit(note)(viewer)}
              canDelete={ContactNotesPolicy.canDelete(note)(viewer)}
              pending={mutations.pending}
              onEdit={(body) => mutations.edit(note.id, body)}
              onDelete={() => mutations.remove(note.id)}
            />
          ))}

          <Separator />

          {ContactNotesPolicy.canCreate(viewer) ? (
            <NoteForm
              label="New note"
              submitLabel="Add note"
              pending={mutations.pending}
              onSubmit={mutations.add}
            />
          ) : null}
        </Stack>
      </Drawer.Body>
    </>
  );
}
