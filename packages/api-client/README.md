# @repo/api-client

The client for `@repo/contracts`, derived rather than written: paths, methods,
payloads, response decoding and the error union all come from the contract.

```ts
const program = Effect.gen(function* () {
  const client = yield* ApiClient;

  return yield* client.currentTenant.listMembers();
});

Effect.runPromise(program.pipe(Effect.provide(layer({ baseUrl, headers }))));
```

Failures arrive as the contract's tagged errors (`Unauthorized`, `Forbidden`,
`NotFound`, `Conflict`), so callers branch on `_tag` instead of on status codes.

`headers` is where identity goes. It is deliberately an option rather than part
of the contract, so the console can build the layer per request and swapping the
dev header stub for real sessions is a change to one call site.
