import { Alert, Card, Heading } from "@chakra-ui/react";
import type { Role } from "@repo/policies/roles";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { PageHeader } from "../../components/PageHeader";
import { TenantTabs } from "../../components/TenantTabs";
import { membersQueryOptions } from "../../modules/tenants/queries";
import { AddMemberForm } from "./ui/AddMemberForm";
import { MembersTable } from "./ui/MembersTable";
import { useMemberMutations } from "./useMemberMutations";

// The page cannot import `Route` from the route file — that file imports this
// one. `getRouteApi` reads the same route by id, with the same types.
const route = getRouteApi("/tenants/$tenantId");

export function MembersPage() {
  const { tenantId } = route.useParams();

  // remount per tenant: a mutation's error must not survive navigation into
  // another tenant
  return <TenantMembers key={tenantId} tenantId={tenantId} />;
}

function TenantMembers({ tenantId }: { tenantId: string }) {
  // the loader primed this; reading it here keeps the page subscribed, so a
  // mutation's invalidation refreshes the table without re-running any loader
  const { data } = useSuspenseQuery(membersQueryOptions(tenantId));
  const { members, viewer } = data;
  const mutations = useMemberMutations(tenantId);

  const ownerCount = members.filter((member) => member.role === "owner").length;

  const handleAdd = (userId: number, role: Role) =>
    mutations.add(userId, role).then(
      () => true,
      () => false,
    );

  return (
    <>
      <PageHeader
        eyebrow="Tenant"
        title="Members"
        description="Roles are enforced by the API. The controls below are disabled by the same rules, so nothing is offered that would be refused."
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
          <MembersTable
            members={members}
            viewer={viewer}
            ownerCount={ownerCount}
            pending={mutations.pending}
            onChangeRole={mutations.changeRole}
            onRemove={mutations.remove}
          />
        </Card.Body>
      </Card.Root>

      <Card.Root mt="6">
        <Card.Header>
          <Heading as="h2" size="sm" textTransform="uppercase" letterSpacing="wide">
            Add a member
          </Heading>
        </Card.Header>
        <Card.Body>
          <AddMemberForm viewer={viewer} pending={mutations.pending} onSubmit={handleAdd} />
        </Card.Body>
      </Card.Root>
    </>
  );
}
