import { createFileRoute, notFound, stripSearchParams } from "@tanstack/react-router";
import { Effect, Option, Schema } from "effect";
import { ContactsPage } from "../../pages/tenant-contacts-page/ContactsPage";
import { loadContacts } from "../../pages/tenant-contacts-page/loader";
import { validator } from "../../shared/validator";

const firstPage = 1;

/**
 * The page number as it travels in the address bar. A hand-edited `?page=zero`
 * falls back to the first page rather than erroring the route — a bad search
 * param is a wrong address, not a failure worth an error boundary.
 */
const PageNumber = Schema.Int.check(Schema.isGreaterThan(0)).pipe(
  Schema.catchDecoding(() => Effect.succeed(Option.some(firstPage))),
);

const ContactsSearch = Schema.Struct({
  page: Schema.optional(PageNumber),
});

// `$tenantId_` opts out of nesting under the members route: contacts is a
// sibling page at /tenants/:id/contacts, not a child rendered inside it.
export const Route = createFileRoute("/tenants/$tenantId_/contacts")({
  ssr: true,
  beforeLoad: ({ params }) => {
    const tenantId = Number(params.tenantId);

    if (!Number.isSafeInteger(tenantId) || tenantId <= 0) {
      throw notFound();
    }
  },
  validateSearch: validator(ContactsSearch),
  // keeps ?page=1 out of the address bar while the loader still receives it
  search: { middlewares: [stripSearchParams({ page: firstPage })] },
  // what the loader is keyed on: navigating to another page re-runs it
  loaderDeps: ({ search }) => ({ page: search.page ?? firstPage }),
  loader: loadContacts,
  component: ContactsPage,
});
