# @repo/policies

Authorization rules, shared verbatim by the API and the console UI.

This package is a leaf: it has no dependencies, which is what makes it safe to
pull into a browser bundle. Everything in it is a pure predicate over an actor
and, where the decision depends on the state of the resource, a couple of plain
numbers alongside it.

When the decision depends on the resource itself — who wrote a contact note —
the predicate is curried over the fields it reads (`canEdit(note)(actor)`), typed
as a small shape rather than the wire model. The API loads the resource first
(a 404 before any 403) and then authorizes against it; the console passes the
same object it rendered.

The server is the enforcing boundary — it runs these predicates inside
`authorize(...)` and refuses the request. The UI runs the same predicates only
to avoid offering an action that would be refused. Never the other way round.
