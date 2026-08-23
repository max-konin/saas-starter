import { Data } from "effect";

/** A policy from @repo/policies refused the caller. Carries no HTTP meaning. */
export class NotPermitted extends Data.TaggedError("NotPermitted")<{}> {}
