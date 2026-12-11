---
'@cookbook/pathkit': major
---

`compile()` and `match()` check constraint params and look up constraints once, when the route is created.

- Invalid constraint params, such as `{id:range(a,b)}` or `{id:int(5)}`, throw `invalid-constraint` when the route is created, with the same message as before. Before, the route was created and the error was thrown by the first call that checked a value, or never for an optional param that was never given. `validateRoute()` is unchanged.
- A route keeps the constraints it was created with. Registering, replacing or unregistering a constraint afterwards no longer changes routes that already exist, so register custom constraints before creating the routes that use them.
- A constraint that is not registered when the route is created throws `unknown-constraint` at once, as strict `match()` already did. `compile()` keeps its message, and `match()` uses the strict-mode message in both modes. Before, `compile()` threw it only when a value was given, and non-strict `match()` never matched a path that had a value for the param.
- Routes with constraints match and build faster, since no constraint lookup runs per call.
