import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isNotFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { addNote, deleteNote, editNote } from "../../modules/contacts/functions";
import { noteKeys } from "../../modules/contacts/queries";

const describeFailure = (cause: unknown): string => {
  // the note — or its contact — was deleted between the render and the click
  if (isNotFound(cause)) {
    return "That note no longer exists. The list has been refreshed.";
  }

  return cause instanceof Error ? cause.message : "The change could not be saved.";
};

const settle = (write: Promise<unknown>) =>
  write.then(
    () => true,
    () => false,
  );

/**
 * The writes on one contact's notes. Each invalidates that contact's list and
 * nothing else; none is optimistic, since a refused edit is exactly the case
 * this feature exists to demonstrate.
 */
export function useNoteMutations(tenantId: string, contactId: number) {
  const queryClient = useQueryClient();

  const runAdd = useServerFn(addNote);
  const runEdit = useServerFn(editNote);
  const runDelete = useServerFn(deleteNote);

  const invalidateNotes = () =>
    queryClient.invalidateQueries({ queryKey: noteKeys.all(tenantId, contactId) });

  const add = useMutation({
    mutationFn: (body: string) => runAdd({ data: { tenantId, contactId, body } }),
    onSettled: invalidateNotes,
  });

  const edit = useMutation({
    mutationFn: (input: { noteId: number; body: string }) =>
      runEdit({ data: { tenantId, contactId, ...input } }),
    onSettled: invalidateNotes,
  });

  const remove = useMutation({
    mutationFn: (noteId: number) => runDelete({ data: { tenantId, contactId, noteId } }),
    onSettled: invalidateNotes,
  });

  const failure = [add.error, edit.error, remove.error].find((error) => error != null);

  return {
    /** Each resolves with whether the write was saved, so a form can reset or close. */
    add: (body: string) => settle(add.mutateAsync(body)),
    edit: (noteId: number, body: string) => settle(edit.mutateAsync({ noteId, body })),
    remove: (noteId: number) => remove.mutate(noteId),
    pending: add.isPending || edit.isPending || remove.isPending,
    error: failure ? describeFailure(failure) : undefined,
  };
}
