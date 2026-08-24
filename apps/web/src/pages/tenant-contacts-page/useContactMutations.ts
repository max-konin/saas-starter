import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isNotFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { createContact, deleteContact } from "../../modules/contacts/functions";
import { contactKeys } from "../../modules/contacts/queries";

export type NewContactValues = {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly company?: string;
};

const describeFailure = (cause: unknown): string => {
  // the contact was deleted by somebody else between the render and the click
  if (isNotFound(cause)) {
    return "That contact no longer exists. The list has been refreshed.";
  }

  return cause instanceof Error ? cause.message : "The change could not be saved.";
};

/**
 * The two writes this page performs. Both invalidate every page of the tenant's
 * contacts rather than the page on screen: an insert or a delete shifts rows
 * across page boundaries, so refreshing only the current page would leave the
 * neighbouring ones stale.
 *
 * Neither is optimistic. Where a row lands depends on the server's ordering and
 * on the page size, so an optimistic list would guess — and be wrong at every
 * page boundary.
 */
export function useContactMutations(tenantId: string) {
  const queryClient = useQueryClient();

  const runCreate = useServerFn(createContact);
  const runDelete = useServerFn(deleteContact);

  const invalidateContacts = () =>
    queryClient.invalidateQueries({ queryKey: contactKeys.all(tenantId) });

  const create = useMutation({
    mutationFn: (values: NewContactValues) => runCreate({ data: { tenantId, ...values } }),
    onSettled: invalidateContacts,
  });

  const remove = useMutation({
    mutationFn: (contactId: number) => runDelete({ data: { tenantId, contactId } }),
    onSettled: invalidateContacts,
  });

  const failure = [create.error, remove.error].find((error) => error != null);

  return {
    /** Resolves with whether the contact was saved, so the form can reset. */
    create: (values: NewContactValues) =>
      create.mutateAsync(values).then(
        () => true,
        () => false,
      ),
    remove: (contactId: number) => remove.mutate(contactId),
    /** One write at a time: the controls hold still while any of them is in flight. */
    pending: create.isPending || remove.isPending,
    error: failure ? describeFailure(failure) : undefined,
  };
}
