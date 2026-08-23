import { Badge, Button, NativeSelect, Stack, Table, Text } from "@chakra-ui/react";
import type { Member } from "@repo/contracts/tenants/models";
import { roles, type Role } from "@repo/policies/roles";

export type MemberRowProps = {
  readonly member: Member;
  readonly isSelf: boolean;
  readonly canChangeRole: boolean;
  readonly canRemove: boolean;
  /** Whether switching this member to `role` would leave the tenant ownerless. */
  readonly isRoleAllowed: (role: Role) => boolean;
  readonly onChangeRole: (role: Role) => void;
  readonly onRemove: () => void;
};

export function MemberRow({
  member,
  isSelf,
  canChangeRole,
  canRemove,
  isRoleAllowed,
  onChangeRole,
  onRemove,
}: MemberRowProps) {
  const handleRoleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const role = roles.find((candidate) => candidate === event.target.value);

    if (role && role !== member.role) {
      onChangeRole(role);
    }
  };

  return (
    <Table.Row>
      <Table.Cell>
        <Stack gap="0.5">
          <Text fontWeight="medium">
            {member.name ?? `User ${member.userId}`}
            {isSelf ? (
              <Badge ml="2" size="sm" colorPalette="brand">
                you
              </Badge>
            ) : null}
          </Text>
          <Text fontSize="sm" color="fg.muted" fontFamily="mono">
            {member.email}
          </Text>
        </Stack>
      </Table.Cell>
      <Table.Cell>
        <NativeSelect.Root size="sm" width="32" disabled={!canChangeRole}>
          <NativeSelect.Field
            aria-label={`Role for ${member.name ?? member.userId}`}
            value={member.role}
            onChange={handleRoleChange}
          >
            {roles.map((role) => (
              // the last owner cannot be demoted, so those options are closed
              <option key={role} value={role} disabled={!isRoleAllowed(role)}>
                {role}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
      </Table.Cell>
      <Table.Cell color="fg.muted" fontFamily="mono" fontSize="sm">
        {member.joinedAt.toISOString().slice(0, 10)}
      </Table.Cell>
      <Table.Cell textAlign="end">
        <Button
          size="xs"
          variant="outline"
          colorPalette="red"
          disabled={!canRemove}
          onClick={onRemove}
        >
          {isSelf ? "Leave" : "Remove"}
        </Button>
      </Table.Cell>
    </Table.Row>
  );
}
