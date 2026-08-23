import { createFileRoute, notFound } from "@tanstack/react-router";
import { loadMembers } from "../../pages/tenant-members-page/loader";
import { MembersPage } from "../../pages/tenant-members-page/MembersPage";

export const Route = createFileRoute("/tenants/$tenantId")({
  ssr: true,
  // a tenant id that is not a positive integer is an address that does not
  // exist, not an error to report
  beforeLoad: ({ params }) => {
    const tenantId = Number(params.tenantId);

    if (!Number.isSafeInteger(tenantId) || tenantId <= 0) {
      throw notFound();
    }
  },
  loader: loadMembers,
  component: MembersPage,
});
