import { createFileRoute } from "@tanstack/react-router";
import { loadMembers } from "../../pages/tenant-members-page/loader";
import { MembersPage } from "../../pages/tenant-members-page/MembersPage";

export const Route = createFileRoute("/tenants/$tenantId")({
  ssr: true,
  loader: loadMembers,
  component: MembersPage,
});
