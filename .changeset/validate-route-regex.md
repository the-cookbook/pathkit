---
'@cookbook/pathkit': patch
---

`validateRoute()` throws a `PathKitError` with code `invalid-constraint` for a `regex()` pattern that is not a valid regular expression, such as `{id:regex([)}`. It accepted such routes before, though `match()` throws on them and `compile()` throws once the param is given. `compile()` and `match()` are unchanged. A wrapped message that already ends with a period, from a built-in or a custom constraint, no longer gets a second one before the route.
