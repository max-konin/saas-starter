# @repo/contracts

The HTTP surface, declared once. `apps/backend` implements it with
`HttpApiBuilder`, `@repo/api-client` derives a typed client from it, and neither
can drift from the other without a type error.

```
src/
  api.ts                 Api = the groups, assembled
  auth/AuthContext.ts    what an authenticated request carries
  auth/middleware.ts     the middleware declaration private endpoints are tagged with
  tenants/models.ts      wire models — declared, not inferred from database rows
  tenants/inputs.ts      endpoint payloads
  tenants/api.ts         the endpoints
```

Two rules keep this package honest:

**Wire models are declared here, not inferred from the database.** Deriving them
from a Drizzle row (`typeof tenants.$inferSelect`) makes every column rename a
breaking API change and every internal column a leak. The backend maps rows onto
these models explicitly, which is also where dates become strings.

**How identity travels is not part of the contract.** The middleware declares
that an endpoint is authenticated and may answer 401 or 403; whether that is a
header, a cookie or a bearer token is the server's business and the client
layer's. Replacing the dev stub touches neither this package nor any endpoint.
