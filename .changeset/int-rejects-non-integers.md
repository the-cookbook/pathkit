---
'@cookbook/pathkit': major
---

The `int` constraint rejects non-integers when `compile()` builds a path, as `match()` already did through its pattern. `compile('/users/{id:int}')` used to build `/users/3.14` from `3.14`, and also accepted `'1.5'`, `'1e3'`, `' 42'` and `true`. These now throw `constraint-violation` with `Parameter "id" must be an integer, instead got '3.14'` (`true` keeps the `must be a number` message). Integer numbers below `1e21` and text written as digits with an optional leading minus are accepted, the same text `match()` accepts, so every path `compile()` builds for an `int` param is one `match()` accepts. Strict `match()` now throws for such values instead of matching them.
