import type { ApiClient } from "@repo/api-client/ApiClient";
import { notFound } from "@tanstack/react-router";
import { Cause, Effect, Exit } from "effect";
import { runTraced } from "../observability/telemetry.server";
import { backendLayer } from "./client.server";

/** A declared API failure, translated into words the console can show. */
export class BackendError extends Error {
  override readonly name = "BackendError";
}

/**
 * Every tag the contract's endpoints can fail with today. The `satisfies`
 * check below keeps the table total for this list; a NEW error tag added to
 * the contract shows up as an unknown at runtime — logged, reported as
 * unavailable — until it is added here. The tags are strings on the wire, so a
 * compile-time link to the contract's error union is not available to check
 * against; this list is the console's half of that contract.
 */
const knownFailures = {
  Unauthorized: () => new BackendError("You are not signed in."),
  Forbidden: () => new BackendError("You do not have access to this."),
  Conflict: () => new BackendError("That change conflicts with the current state."),
  // handled by the route's notFoundComponent
  NotFound: () => notFound(),
} as const satisfies Record<string, () => unknown>;

const isKnownTag = (tag: string): tag is keyof typeof knownFailures => tag in knownFailures;

const toRouterError = (error: { readonly _tag: string }) => {
  if (isKnownTag(error._tag)) {
    return knownFailures[error._tag]();
  }

  console.error("backend returned an undeclared error:", error);

  return new BackendError("The API is unavailable.");
};

export interface RunBackendOptions {
  /**
   * Names the span this call runs in, and through it every span the API opens
   * underneath. Name it after the operation a person would recognise —
   * `tenants.listMembers`, not `POST`.
   */
  readonly name: string;
  /**
   * The tenant the call acts within, when the endpoint is tenant-scoped.
   */
  readonly tenantId?: number;
}

/**
 * Runs a program against the API and translates its declared failures into the
 * primitives the router understands. A defect — a bug, not a declared failure —
 * is logged server-side with its full cause and reaches the browser only as a
 * generic message.
 *
 * The whole call runs inside one span, so a slow page has an answer: the trace
 * shows whether the time went into the network, the API's authorization, or a
 * single statement in Postgres.
 */
export const runBackend = async <A, E extends { readonly _tag: string }>(
  effect: Effect.Effect<A, E, ApiClient>,
  { name, tenantId }: RunBackendOptions,
): Promise<A> => {
  const exit = await runTraced(name, effect.pipe(Effect.provide(backendLayer(tenantId))));

  if (Exit.isSuccess(exit)) {
    return exit.value;
  }

  const failure = exit.cause.reasons.find(Cause.isFailReason);

  if (failure) {
    throw toRouterError(failure.error);
  }

  console.error("backend call died:", exit.cause);

  throw new BackendError("The API is unavailable.");
};
