import { Schema } from "effect";

/** Identifiers on the wire: positive integers, whether in a body or a path. */
export const Id = Schema.Int.check(Schema.isGreaterThan(0));

export const IdFromString = Schema.FiniteFromString.check(Schema.isInt(), Schema.isGreaterThan(0));
