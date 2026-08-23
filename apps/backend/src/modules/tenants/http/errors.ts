import { Effect } from "effect";
import { HttpApiError } from "effect/unstable/httpapi";
import type { NotPermitted } from "../../../shared/auth/errors.ts";
import type { DbError } from "../../../shared/db/Db.ts";
import type {
  MembershipConflict,
  MembershipNotFound,
  TenantMustKeepAnOwner,
  TenantSlugTaken,
} from "../errors.ts";

type ModuleError =
  | NotPermitted
  | TenantMustKeepAnOwner
  | TenantSlugTaken
  | MembershipNotFound
  | MembershipConflict
  | DbError;

/**
 * The only place in the module that knows about status codes: module errors in,
 * contract errors out. Everything behind this line — use-cases, queries,
 * policies — stays testable without a server.
 *
 * `satisfies Record<...>` is what keeps this honest: a new module error fails to
 * compile here, naming the tag it is missing.
 */
const contractErrors = {
  NotPermitted: () => new HttpApiError.Forbidden(),
  // an invariant, not a permission: the request was allowed but the change
  // conflicts with the state the tenant must stay in
  TenantMustKeepAnOwner: () => new HttpApiError.Conflict(),
  TenantSlugTaken: () => new HttpApiError.Conflict(),
  MembershipNotFound: () => new HttpApiError.NotFound(),
  MembershipConflict: () => new HttpApiError.Conflict(),
} as const satisfies Record<Exclude<ModuleError, DbError>["_tag"], () => unknown>;

/**
 * Derived from the table above rather than written out, so the mapping and its
 * type cannot drift apart.
 *
 * It distributes over the error union so each endpoint keeps exactly the errors
 * it can actually produce: `delete`, which only ever raises `NotPermitted`,
 * does not silently acquire a 404 and a 409 in its contract.
 */
type ContractError<E> = E extends { readonly _tag: keyof typeof contractErrors }
  ? ReturnType<(typeof contractErrors)[E["_tag"]]>
  : never;

/**
 * A database failure is not part of the contract, so it becomes a defect and
 * surfaces as a 500 rather than being smuggled into a declared error union.
 *
 * The cast is unavoidable: narrowing `error` narrows the value, not the still
 * unresolved `E`, and a conditional type over an unresolved type parameter is
 * opaque to assignability. It is the one assertion in the module, and the
 * `satisfies` above is what backs it.
 */
export const toContractErrors = <A, E extends ModuleError, R>(
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, ContractError<E>, R> =>
  Effect.catch(effect, (error) =>
    error._tag === "DbError"
      ? Effect.die(error)
      : Effect.fail(contractErrors[error._tag]() as ContractError<E>),
  );
