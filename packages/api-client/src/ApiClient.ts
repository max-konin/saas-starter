import { Api } from "@repo/contracts/api";
import { Context, Effect, Layer } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/unstable/http";
import type { HttpApi } from "effect/unstable/httpapi";
import { HttpApiClient } from "effect/unstable/httpapi";

type Groups = typeof Api extends HttpApi.HttpApi<infer _Id, infer G> ? G : never;

/**
 * The client is derived from the contract, not written by hand: paths, methods,
 * payloads, response decoding and the error union all come from `Api`. An
 * endpoint that changes shape breaks the call sites at compile time.
 */
export type ApiClientShape = HttpApiClient.Client<Groups>;

export class ApiClient extends Context.Service<ApiClient, ApiClientShape>()("app/ApiClient") {}

export type ApiClientOptions = {
  readonly baseUrl: string;
  /**
   * Sent with every request. Identity lives here rather than in the contract,
   * so replacing the dev header stub with real sessions is a change to this
   * option and nothing else.
   */
  readonly headers?: Record<string, string> | undefined;
};

export const layer = ({ baseUrl, headers }: ApiClientOptions): Layer.Layer<ApiClient> =>
  Layer.effect(
    ApiClient,
    Effect.gen(function* () {
      return yield* HttpApiClient.make(Api, {
        baseUrl,
        transformClient: headers
          ? HttpClient.mapRequest(HttpClientRequest.setHeaders(headers))
          : undefined,
      });
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
