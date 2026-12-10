---
'@cookbook/pathkit': minor
---

Add opt-in parameter encoding, machine-readable error codes and scoped constraints. All additions are opt-in and existing behavior, error messages and option types are unchanged.

- `compile()` accepts `encode: true` to encode parameter values with `encodeURIComponent`, or `encode: (value) => string` for a custom encoder. Wildcard values are encoded per segment so delimiters are kept. Constraints still validate the unencoded value. Encoding is off by default.
- Errors thrown by pathkit are now `PathKitError` instances. `PathKitError` extends `Error`, keeps the same messages and `name`, and adds `code` (`invalid-pattern`, `duplicate-param`, `unknown-constraint`, `invalid-constraint`, `constraint-violation`, `missing-param`, `invalid-param`) and `param`.
- `compile()`, `match()` and `validateRoute()` accept a `constraints` option with constraints scoped to that call. Scoped constraints take precedence over the global registry and are never registered globally.
- `compile()` builds its prune regular expression once per compiled route instead of on every call, making path building about 2x faster.
- New exported types: `EncodeOptions`, `EncodeParam`, `ConstraintMap`, `ConstraintOptions` and `PathKitErrorCode`. `CompileOptions` and `MatchOptions` are unchanged, so types derived from them (such as `Required<MatchOptions>`) keep compiling.
