---
'@cookbook/pathkit': minor
---

Constraints can implement an optional `prepare(params)` that parses the constraint params once and returns a `(value) => boolean` test. `match()` and `compile()` prepare each route's constraints when the route is created and call the test instead of the constraint, so a value that fails a constraint in a non-strict match is rejected without building an error. For params that pass `verify`, the test must return `true` exactly when calling the constraint would not throw. All built-in constraints implement `prepare`; constraints without it work as before, and constraints registered or replaced later still apply.
