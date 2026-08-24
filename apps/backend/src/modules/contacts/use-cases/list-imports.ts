import { AuthContext } from "@repo/contracts/auth/AuthContext";
import { ContactsPolicy } from "@repo/policies/contacts/policies";
import { Effect, Option } from "effect";
import { authorize } from "../../../shared/auth/authorize.ts";
import { ImportNotFound } from "../errors.ts";
import { findImport, listImports } from "../models/queries.ts";

/** How many past imports the console is shown. It is a history, not an archive. */
const recentImports = 20;

export const listRecentImports = Effect.gen(function* () {
  yield* authorize(ContactsPolicy.canView);

  const { tenant } = yield* AuthContext;

  return yield* listImports(tenant.id, recentImports);
}).pipe(Effect.withSpan("contacts.listImports"));

/**
 * The endpoint the console polls while an import runs. Scoped by tenant, so an
 * import id from elsewhere is a 404 rather than somebody else's progress.
 */
export const getImport = Effect.fn("contacts.getImport")(function* (importId: number) {
  yield* authorize(ContactsPolicy.canView);

  const { tenant } = yield* AuthContext;

  const found = yield* findImport(tenant.id, importId);

  if (Option.isNone(found)) {
    return yield* new ImportNotFound();
  }

  return found.value;
});
