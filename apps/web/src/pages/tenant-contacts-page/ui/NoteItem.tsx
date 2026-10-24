import { Button, HStack, Stack, Text } from "@chakra-ui/react";
import type { ContactNote } from "@repo/contracts/contacts/models";
import { useState } from "react";
import { NoteForm } from "./NoteForm";

export type NoteItemProps = {
  readonly note: ContactNote;
  readonly canEdit: boolean;
  readonly canDelete: boolean;
  readonly pending: boolean;
  /** Resolves with whether the edit was saved. */
  readonly onEdit: (body: string) => Promise<boolean>;
  readonly onDelete: () => void;
};

export function NoteItem({ note, canEdit, canDelete, pending, onEdit, onDelete }: NoteItemProps) {
  const [editing, setEditing] = useState(false);
  const author = note.authorName ?? `User ${note.authorId}`;
  const edited = note.updatedAt.getTime() > note.createdAt.getTime();

  const handleEdit = (body: string) =>
    onEdit(body).then((saved) => {
      if (saved) {
        setEditing(false);
      }

      return saved;
    });

  if (editing) {
    return (
      <NoteForm
        label={`Edit note by ${author}`}
        defaultBody={note.body}
        submitLabel="Save"
        pending={pending}
        onSubmit={handleEdit}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <Stack gap="1" role="article" aria-label={`Note by ${author}`}>
      <Text whiteSpace="pre-wrap">{note.body}</Text>
      <HStack justify="space-between">
        <Text fontSize="sm" color="fg.muted">
          {author} · {note.createdAt.toISOString().slice(0, 10)}
          {edited ? " · edited" : ""}
        </Text>
        <HStack gap="1">
          <Button
            size="xs"
            variant="ghost"
            disabled={!canEdit || pending}
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
          <Button
            size="xs"
            variant="ghost"
            colorPalette="red"
            disabled={!canDelete || pending}
            onClick={onDelete}
          >
            Delete
          </Button>
        </HStack>
      </HStack>
    </Stack>
  );
}
