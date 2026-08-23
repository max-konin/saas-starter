# @repo/policies

Authorization rules, shared verbatim by the API and the console UI.

This package is a leaf: it has no dependencies, which is what makes it safe to
pull into a browser bundle. Everything in it is a pure predicate over an actor
and, where the decision depends on the state of the resource, a couple of plain
numbers alongside it.

The server is the enforcing boundary — it runs these predicates inside
`authorize(...)` and refuses the request. The UI runs the same predicates only
to avoid offering an action that would be refused. Never the other way round.
