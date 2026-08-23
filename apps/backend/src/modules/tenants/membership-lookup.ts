import { Effect, Layer } from "effect";
import { MembershipLookup } from "../../shared/auth/auth-context-middleware.ts";
import { Db } from "../../shared/db/Db.ts";
import { findMembership } from "./models/queries.ts";

export const MembershipLookupLive = Layer.effect(
  MembershipLookup,
  Effect.gen(function* () {
    const db = yield* Db;

    return {
      find: (tenantId, userId) =>
        findMembership(tenantId, userId).pipe(Effect.provideService(Db, db)),
    };
  }),
);
