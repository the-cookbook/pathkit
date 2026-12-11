---
'@cookbook/pathkit': major
---

`compile()` and `match()` infer param types from a literal route, so unknown, missing and wrongly typed params are type errors.

- `compile('/users/{id:int}')` accepts `{ id: 42 }` and `{ id: '42' }`, and rejects `{ userId: 42 }`, `{ id: true }`, `{}` and a call without params. The params argument is optional only when every param is optional.
- Accepted values by constraint: ``number | `${number}` `` for `int`, `decimal`, `min`, `max` and `range`; `string` for `uuid` and `hex`; the listed values for `list(a|b)`, plus the number or boolean that prints as a listed value (`12` for `12`, none for `01`). Other constraints, and constraints passed in the `constraints` option, keep `string | number | boolean`. Wildcards also accept arrays, and optional params also accept `null` and `undefined`. Non-wildcard params no longer accept arrays in the types; the runtime still joins them.
- `match()` results expose only the declared params, typed `` `${number}` `` for `int`, `decimal`, `min`, `max` and `range` (so matched params can be passed back to `compile()`), a list param's values, `string[]` for wildcards with `wildcardFormat: 'array'`, and `string` otherwise. Optional params are optional keys.
- A malformed literal route, such as `'/users/{id'` or a repeated param name, is a type error.
- Routes typed as `string` keep the previous loose types. In generic code, widen a generic route to `string`, for example `compile(route as string)`.
- New exported types: `RouteParams`, `RouteParam`, `InferCompileParams`, `InferMatchParams` and `CompileParams`. `MatchResult` is now exported from the main entry and takes the params type as an optional argument.

Runtime validation still applies: ranges, integers, number formats, UUIDs, hex digits, lengths and regex constraints are checked when a path is built or matched.
