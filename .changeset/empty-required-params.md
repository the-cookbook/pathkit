---
'@cookbook/pathkit': patch
---

Fix `compile` accepting empty values for required parameters (#1).

`compile()` now throws `Missing required parameter` when a required parameter is `''` or an array that joins to `''` (such as `[]`), instead of emitting a pruned path that `match()` rejects for the same route. This includes required wildcards: use `{*path?}` when a wildcard may be empty. Optional parameters and `match()` behave as before.
