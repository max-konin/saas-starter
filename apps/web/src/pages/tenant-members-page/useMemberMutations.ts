import type { Role } from "@repo/policies/roles";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isNotFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { addMember, changeMemberRole, removeMember } from "../../modules/tenants/functions";
import { tenantKeys, type MembersData } from "../../modules/tenants/queries";

const describeFailure = (cause: unknown): string => {
  // a mutation aimed at a member who is already gone — a concurrent edit,
  // not a failure of this console
  if (isNotFound(cause)) {
    return "That member is no longer in the tenant. The list has been refreshed.";
  }

  return cause instanceof Error ? cause.message : "The change could not be saved.";
};

/**
 * The three writes this page performs, as mutations against one cache entry.
 *
 * Each one states what it changed by invalidating `members(tenantId)` — not by
 * re-running the page's loaders — so the tenant list, the shell and every other
 * query stay untouched. The role change goes further and applies the new role
 * before the request lands, rolling it back if the API refuses: a native select
 * moves the moment it is clicked, so the alternative is showing a role that was
 * never saved.
 */
export function useMemberMutations(tenantId: string) {
  const queryClient = useQueryClient();
  const membersKey = tenantKeys.members(tenantId);

  const runAdd = useServerFn(addMember);
  const runChangeRole = useServerFn(changeMemberRole);
  const runRemove = useServerFn(removeMember);

  const invalidateMembers = () => queryClient.invalidateQueries({ queryKey: membersKey });

  const changeRole = useMutation({
    mutationFn: (input: { userId: number; role: Role }) =>
      runChangeRole({ data: { tenantId, ...input } }),
    onMutate: async (input) => {
      // stop an in-flight refetch from overwriting the optimistic value
      await queryClient.cancelQueries({ queryKey: membersKey });

      const previous = queryClient.getQueryData<MembersData>(membersKey);

      queryClient.setQueryData<MembersData>(
        membersKey,
        (current) =>
          current && {
            ...current,
            members: current.members.map((member) =>
              member.userId === input.userId ? { ...member, role: input.role } : member,
            ),
          },
      );

      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(membersKey, context.previous);
      }
    },
    // whatever happened, the server's answer is the one that stands
    onSettled: invalidateMembers,
  });

  const remove = useMutation({
    mutationFn: (userId: number) => runRemove({ data: { tenantId, userId } }),
    onSettled: invalidateMembers,
  });

  const add = useMutation({
    mutationFn: (input: { userId: number; role: Role }) => runAdd({ data: { tenantId, ...input } }),
    onSettled: invalidateMembers,
  });

  const failure = [changeRole.error, remove.error, add.error].find((error) => error != null);

  return {
    changeRole: (userId: number, role: Role) => changeRole.mutate({ userId, role }),
    remove: (userId: number) => remove.mutate(userId),
    add: (userId: number, role: Role) => add.mutateAsync({ userId, role }),
    /** One write at a time: the controls hold still while any of them is in flight. */
    pending: changeRole.isPending || remove.isPending || add.isPending,
    error: failure ? describeFailure(failure) : undefined,
  };
}
