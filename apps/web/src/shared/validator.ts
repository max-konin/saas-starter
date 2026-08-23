import type { StandardSchemaV1 } from "@standard-schema/spec";
import { Schema } from "effect";

/**
 * Effect Schema in the shape `createServerFn().validator()` and `validateSearch`
 * accept. One schema language across the repo: the same definitions the API
 * contract is written in also validate the console's own RPC inputs.
 *
 * Synchronous for synchronous schemas, which is what route matching requires.
 */
export const validator = <S extends Parameters<typeof Schema.toStandardSchemaV1>[0]>(schema: S) =>
  Schema.toStandardSchemaV1(schema);

export type { StandardSchemaV1 };
