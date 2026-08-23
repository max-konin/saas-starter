import { Data } from "effect";

/**
 * What can go wrong in this module, stated in the module's own words. Nothing
 * here knows about status codes: `http/errors.ts` maps these onto the contract
 * at the edge, and a use-case stays testable without a server.
 */
export class MembershipNotFound extends Data.TaggedError("MembershipNotFound")<{}> {}

export class TenantMustKeepAnOwner extends Data.TaggedError("TenantMustKeepAnOwner")<{}> {}

/**
 * The membership could not be created: either it already exists, or the user id
 * does not. Both surface from the database as a constraint violation, and the
 * distinction is not worth a second round trip to establish.
 */
export class MembershipConflict extends Data.TaggedError("MembershipConflict")<{}> {}

export class TenantSlugTaken extends Data.TaggedError("TenantSlugTaken")<{}> {}
