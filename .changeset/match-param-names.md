---
'@cookbook/pathkit': patch
---

`match()` throws a `PathKitError` with code `invalid-pattern` for a param name that is not a JavaScript identifier, such as `{my-name}`. It threw a `SyntaxError` from the regex engine before. A name with `>` in it, such as `{a>x}`, now throws too: its text went into the regex, so such a route never set the param and matched the wrong paths. `compile()` and `validateRoute()` still accept these names.
