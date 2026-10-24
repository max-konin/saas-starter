import { Effect } from "effect";
import { HttpApiError } from "effect/unstable/httpapi";
import type { NotPermitted } from "../../../shared/auth/errors.ts";
import type { DbError } from "../../../shared/db/Db.ts";
import type {
  ContactEmailTaken,
  ContactNotFound,
  ImportNotFound,
  InvalidCsv,
  NoteNotFound,
} from "../errors.ts";

type ModuleError =
  | NotPermitted
  | ContactEmailTaken
  | ContactNotFound
  | ImportNotFound
  | NoteNotFound
  | InvalidCsv
  | DbError;

/**
 * The module's only view of status codes — the same shape the tenants module
 * uses, and for the same reason: `satisfies Record<...>` fails to compile when
 * a new module error has no mapping, naming the tag that is missing.
 */
const contractErrors = {
  NotPermitted: () => new HttpApiError.Forbidden(),
  ContactEmailTaken: () => new HttpApiError.Conflict(),
  ContactNotFound: () => new HttpApiError.NotFound(),
  ImportNotFound: () => new HttpApiError.NotFound(),
  NoteNotFound: () => new HttpApiError.NotFound(),
  // the upload itself is unusable, which is the caller's mistake to fix
  InvalidCsv: () => new HttpApiError.BadRequest(),
} as const satisfies Record<Exclude<ModuleError, DbError>["_tag"], () => unknown>;

/**
 * Distributes over the error union so each endpoint keeps exactly the errors it
 * can raise: `list` does not silently acquire a 404 and a 409 in its contract.
 */
type ContractError<E> = E extends { readonly _tag: keyof typeof contractErrors }
  ? ReturnType<(typeof contractErrors)[E["_tag"]]>
  : never;

/**
 * A database failure is not part of the contract: it becomes a defect and a 500
 * rather than being smuggled into a declared error union. The cast is the same
 * unavoidable one as in the tenants module — narrowing the value does not narrow
 * the unresolved `E` — and the `satisfies` above is what backs it.
 */
export const toContractErrors = <A, E extends ModuleError, R>(
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, ContractError<E>, R> =>
  Effect.catch(effect, (error) =>
    error._tag === "DbError"
      ? Effect.die(error)
      : Effect.fail(contractErrors[error._tag]() as ContractError<E>),
  );
