import { Api } from "@repo/contracts/api";
import { Context, Effect, Layer } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/unstable/http";
import { HttpApiClient } from "effect/unstable/httpapi";

/**
 * The client is derived from the contract, not written by hand: paths, methods,
 * payloads, response decoding and the error union all come from `Api`. An
 * endpoint that changes shape breaks the call sites at compile time.
 *
 * The shape is taken from what `HttpApiClient.make` actually returns, so
 * anything the contract grows — new groups, api-level errors — flows through
 * without this file naming it.
 */
export type ApiClientShape = Effect.Success<ReturnType<typeof makeClient>>;

const makeClient = (options?: {
  readonly baseUrl?: string;
  readonly transformClient?: (client: HttpClient.HttpClient) => HttpClient.HttpClient;
}) => HttpApiClient.make(Api, options);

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
    makeClient({
      baseUrl,
      transformClient: headers
        ? HttpClient.mapRequest(HttpClientRequest.setHeaders(headers))
        : undefined,
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
