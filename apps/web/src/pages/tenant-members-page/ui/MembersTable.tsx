import { Table } from "@chakra-ui/react";
import type { Member } from "@repo/contracts/tenants/models";
import type { Actor } from "@repo/policies/roles";
import { TenantsPolicy } from "@repo/policies/tenants/policies";
import { MemberRow } from "./MemberRow";

export type MembersTableProps = {
  readonly members: ReadonlyArray<Member>;
  readonly viewer: Actor;
  readonly ownerCount: number;
  /** A mutation is in flight: every control holds still until it lands. */
  readonly pending: boolean;
  readonly onChangeRole: (userId: number, role: Member["role"]) => void;
  readonly onRemove: (userId: number) => void;
};

export function MembersTable({
  members,
  viewer,
  ownerCount,
  pending,
  onChangeRole,
  onRemove,
}: MembersTableProps) {
  // Every predicate below also runs inside the API. Here it only decides what
  // to offer; there it decides what is allowed.
  const canChangeRoles = TenantsPolicy.canChangeRole(viewer);

  return (
    <Table.Root size="md">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeader>Member</Table.ColumnHeader>
          <Table.ColumnHeader>Role</Table.ColumnHeader>
          <Table.ColumnHeader>Joined</Table.ColumnHeader>
          <Table.ColumnHeader textAlign="end">Actions</Table.ColumnHeader>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {members.map((member) => (
          <MemberRow
            key={member.userId}
            member={member}
            isSelf={member.userId === viewer.userId}
            canChangeRole={canChangeRoles && !pending}
            canRemove={
              !pending &&
              TenantsPolicy.canRemoveMember(member.userId, member.role)(viewer) &&
              TenantsPolicy.keepsAnOwnerAfterRemoval(member.role, ownerCount)
            }
            isRoleAllowed={(role) =>
              TenantsPolicy.keepsAnOwnerAfterRoleChange(member.role, role, ownerCount)
            }
            onChangeRole={(role) => onChangeRole(member.userId, role)}
            onRemove={() => onRemove(member.userId)}
          />
        ))}
      </Table.Body>
    </Table.Root>
  );
}
