# @cookbook/pathkit

## 1.1.2

### Patch Changes

- c8c825b: `match()` returns the same matches as 1.1.0 again on routes with several params in one segment when a constraint pattern refers back to a param, as in `/{a}-{b}/{c:regex(\k<a>)}`, when a custom constraint pattern reaches past its own group (an open `[` class or an unclosed lookbehind), or when a param name holds `>`. On such a route, 1.1.1 could reject a path that 1.1.0 matched, match one it rejected, return different params, or fail to build a matcher that 1.1.0 built. A route whose regex fails to compile reports the same error as in 1.1.0.
- c8c825b: `match()` runs in linear time on routes with a wildcard after another param, in the same segment or the next one, such as `/{a}-{*b}`, `/{*a}.{*b}`, `/{*a}/{*b}` or `/{a}/{b?}-{*c}`. On such a route, a crafted path could take quadratic time to match. Matches and params are unchanged.

## 1.1.1

### Patch Changes

- fd6031f: `match()` runs in linear time on routes that hold several params in one segment, such as `/{name}.{ext}`, `/{slug}-{id}` or `/{*path}.{ext}`. On such a route, the regex used to try every split of the segment, so a crafted path could take seconds or more to match (ReDoS). Matches and params are unchanged.

## 1.1.0

### Minor Changes

- 720339b: Add opt-in parameter encoding, machine-readable error codes and scoped constraints. All additions are opt-in and existing behavior, error messages and option types are unchanged.
  - `compile()` accepts `encode: true` to encode parameter values with `encodeURIComponent`, or `encode: (value) => string` for a custom encoder. Wildcard values are encoded per segment so delimiters are kept. Constraints still validate the unencoded value. Encoding is off by default.
  - Errors thrown by pathkit are now `PathKitError` instances. `PathKitError` extends `Error`, keeps the same messages and `name`, and adds `code` (`invalid-pattern`, `duplicate-param`, `unknown-constraint`, `invalid-constraint`, `constraint-violation`, `missing-param`, `invalid-param`) and `param`.
  - `compile()`, `match()` and `validateRoute()` accept a `constraints` option with constraints scoped to that call. Scoped constraints take precedence over the global registry and are never registered globally.
  - `compile()` builds its prune regular expression once per compiled route instead of on every call, making path building about 2x faster.
  - New exported types: `EncodeOptions`, `EncodeParam`, `ConstraintMap`, `ConstraintOptions` and `PathKitErrorCode`. `CompileOptions` and `MatchOptions` are unchanged, so types derived from them (such as `Required<MatchOptions>`) keep compiling.

## 1.0.2

### Patch Changes

- a956aa2: Fix `compile` accepting empty values for required parameters (#1).

  `compile()` now throws `Missing required parameter` when a required parameter is `''` or an array that joins to `''` (such as `[]`), instead of emitting a pruned path that `match()` rejects for the same route. This includes required wildcards: use `{*path?}` when a wildcard may be empty. Optional parameters and `match()` behave as before.

## 1.0.1

### Patch Changes

- a6ff9d3: Fix `match` strict mode so routes with constrained parameters throw validation errors instead of returning a failed match.

  On the previous released `v2.0.0`, constraint regexes could prevent a route from matching before strict constraint validation ran. Strict mode now allows structurally matching constrained parameters first, then validates the captured values and throws when a constraint fails.

## 1.0.0

### Major Changes

- f35b7e8: Add new route matching options for router-style integrations.

  New match options:
  - `end`: controls whether a route must match the full path or can match a path prefix.
  - `sensitive`: controls case-sensitive matching.
  - `wildcardFormat`: controls whether wildcard params are returned as a `string` or `string[]`.
  - `decode`: controls whether matched params are returned raw, decoded with `decodeURIComponent`, or decoded with a custom function.

  Successful match results now include the consumed `path`, which is required for prefix-based middleware mounting.

  Wildcard parameters can now be returned as arrays by passing `wildcardFormat: 'array'`.

  Params are still returned raw by default. Pass `decode: true` to decode params with `decodeURIComponent`, or pass a custom decoder function with `decode: (value) => value`.

  This is marked as a major change because successful match results have an expanded return shape and wildcard params can now be typed as `string[]` when `wildcardFormat: 'array'` is used.

## 0.4.1

### Patch Changes

- db577c1: Improve `regex` constraint normalization when generating route match patterns.

  The `regex` constraint now removes wrapping `^` and unescaped trailing `$` anchors from the provided regex source before composing the final route matcher.

  Examples:

  ```txt
  /posts/{slug:regex(^[a-z0-9-]+$)}
  /posts/{slug:regex([a-z0-9-]+)}
  ```

## 0.4.0

### Minor Changes

- dcc0878: Add support for numeric value constraints with the new `min` and `max` constraints.

  Examples:

  ```ts
  {
    pattern: '/products/{value:decimal:max(10)}',
    path: '/products/9.99',
    matches: {
      match: true,
      params: { value: '9.99' },
    },
  }

  {
    pattern: '/products/{value:decimal:min(1)}',
    path: '/products/9.99',
    matches: {
      match: true,
      params: { value: '9.99' },
    },
  }

  {
    pattern: '/products/{value:decimal:min(1):max(10)}',
    path: '/products/9.99',
    matches: {
      match: true,
      params: { value: '9.99' },
    },
  }
  ```

  Both constraints expect a numeric argument and validate the route parameter value itself.

  `min` validates that the parameter value is greater than or equal to the specified number, while `max` validates that it is less than or equal to the specified number.

  These constraints are different from `minlength` and `maxlength`, which validate the length of the parameter value instead.

- 21e7658: Add support for minimum- and maximum-length route parameters through the new `minlength` and `maxlength` constraints.

  Usage:

  ```txt
  /product/{slug:minlength(3)}
  /product/{slug:maxlength(50)}
  /product/{slug:minlength(3):maxlength(50)}
  ```

  Both constraints expect a positive integer argument. `minlength` validates that the route parameter value has at least the specified number of characters, while `maxlength` validates that it has no more than the specified number of characters.

- 64d4844: Add support for UUID route parameters with the new `uuid` constraint.

  Examples:

  ```ts
  {
    pattern: '/users/{id:uuid}',
    path: '/users/7d444840-9dc0-11d1-b245-5ffdce74fad2',
    matches: {
      match: true,
      params: { id: '7d444840-9dc0-11d1-b245-5ffdce74fad2' },
    },
  }
  ```

  The `uuid` constraint validates that the route parameter value matches the canonical UUID format:

  ```txt
  xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
  ```

  This constraint accepts UUID-like values such as UUID v1, v3, v4, and v5, as long as they use the standard hyphenated UUID format.

### Patch Changes

- 21e7658: Fix decimal constraint validation to accept negative values and add tests coverage.
- 4953807: Fix int constraint validation to accept negative values and add tests coverage.

## 0.3.1

### Patch Changes

- bc195cf: Fix `regex` path constraint validation to require full segment matches.

  Previously, the `regex` constraint validator used the provided expression directly with `RegExp.test(...)`, which allowed partial substring matches. For example, `[a-z0-9-]+` incorrectly accepted `Post` because the substring `ost` matched.

  The validator now uses the constraint's sanitized `toRegExp(...)` source and anchors it as a full-segment match with `^(?:...)$`. This aligns runtime constraint validation with path matching behavior and prevents invalid path params from passing validation.

## 0.3.0

### Minor Changes

- 016d837: Add support for decimal route parameters through the new `decimal` constraint.

  The `range` constraint now validates numeric values more broadly, supporting both integers and decimals instead of only integer-like values.
