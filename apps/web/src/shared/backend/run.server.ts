import type { ApiClient } from "@repo/api-client/ApiClient";
import { notFound } from "@tanstack/react-router";
import { Effect } from "effect";
import { backendLayer } from "./client.server";

/**
 * Errors the API declares, in terms the console can act on. Contract errors are
 * tagged, so this stays exhaustive as the contract grows.
 */
export class BackendError extends Error {
  constructor(
    readonly kind: "unauthorized" | "forbidden" | "conflict" | "unavailable",
    message: string,
  ) {
    super(message);
    this.name = "BackendError";
  }
}

const toRouterError = (error: { readonly _tag: string }) => {
  switch (error._tag) {
    // handled by the route's notFoundComponent
    case "NotFound":
      return notFound();
    case "Unauthorized":
      return new BackendError("unauthorized", "You are not signed in.");
    case "Forbidden":
      return new BackendError("forbidden", "You do not have access to this.");
    case "Conflict":
      return new BackendError("conflict", "That change conflicts with the current state.");
    default:
      return new BackendError("unavailable", "The API is unavailable.");
  }
};

/**
 * Runs a program against the API and translates its declared failures into the
 * primitives the router understands. Everything a route sees is either data or
 * one of these.
 */
export const runBackend = async <A, E extends { readonly _tag: string }>(
  effect: Effect.Effect<A, E, ApiClient>,
  tenantId?: number,
): Promise<A> => {
  const result = await Effect.runPromise(
    Effect.result(effect.pipe(Effect.provide(backendLayer(tenantId)))),
  );

  if (result._tag === "Failure") {
    throw toRouterError(result.failure);
  }

  return result.success;
};
