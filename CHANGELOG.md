# @cookbook/pathkit

## 2.1.0

### Minor Changes

- d8a5c7a: The `DecodeParam` and `WildcardFormat` types can be imported from `@cookbook/pathkit`. Before, only `@cookbook/pathkit/match` exported them.

### Patch Changes

- 9b1c46d: `match()` throws a `PathKitError` with code `invalid-pattern` for a param name that is not a JavaScript identifier, such as `{my-name}`. It threw a `SyntaxError` from the regex engine before. A name with `>` in it, such as `{a>x}`, now throws too: its text went into the regex, so such a route never set the param and matched the wrong paths. `compile()` and `validateRoute()` still accept these names.
- 88a5a26: `validateRoute()` throws a `PathKitError` with code `invalid-constraint` for a `regex()` pattern that is not a valid regular expression, such as `{id:regex([)}`. It accepted such routes before, though `match()` throws on them and `compile()` throws once the param is given. `compile()` and `match()` are unchanged. A wrapped message that already ends with a period, from a built-in or a custom constraint, no longer gets a second one before the route.

## 2.0.2

### Patch Changes

- 1334d35: A route whose regex fails to compile, such as one where a constraint pattern names a group after a param, reports the same error as in 2.0.0 again. 2.0.1 showed its rewritten regex in the message.
- 1ece93d: `match()` returns the same matches as 2.0.0 again on routes with several params in one segment when a constraint pattern refers back to a param, as in `/{a}-{b}/{c:regex(\k<a>)}`, when a custom constraint pattern reaches past its own group (an open `[` class or an unclosed lookbehind), or when a param name holds `>`. On such a route, 2.0.1 could reject a path that 2.0.0 matched, match one it rejected, return different params, or fail to build a matcher that 2.0.0 built.
- a266ea8: `match()` runs in linear time on more routes with two to four optional segments in a row before another param, such as `/{*a}/{b?}/{c?}-{d}`, `/{a}/{b:int?}/{c?}-{d}`, `/{a}x/{b?}/{c?}-{d}` or `/{a?}/{b?}-{c}`. On such a route, a crafted path could take quadratic time to match. A longer run can still take quadratic time, and so can these routes when they also need named groups on Node.js 20 and 22. Matches and params are unchanged.
- ded42f7: `match()` runs in linear time on routes that start a segment with an optional param followed by text and another param, such as `/{a?}-{b}`, `/{a?}-{b?}-{c}` or `/x/{a?}.{b}`. On such a route, a crafted path could still take quadratic time to match. When the route also needs named groups, as with a `uuid` or `hex` constraint (`/{a?}-{b}/{id:uuid}`), this needs a runtime with duplicate named groups, such as Node.js 24; on Node.js 20 and 22 those routes keep their 2.0.1 timing. Matches and params are unchanged.
- 96d0a92: `match()` runs in linear time on more routes with several params: a wildcard after another param in the same segment or the next one, such as `/{a}-{*b}`, `/{*a}.{*b}` or `/{*a}/{*b}`, and an optional segment between two params, such as `/{a}/{b?}-{c}` or `/{a}/{b:int?}-{c}`. On such a route, a crafted path could take quadratic time to match. A wildcard after a param keeps its timing when the delimiter has several characters. When the optional segment is a wildcard, has a constraint or has text before its delimiter, as in `/{a}x/{b?}-{c}`, and the route also needs named groups, as with a `uuid` constraint, Node.js 20 and 22 keep the previous timing. Matches and params are unchanged.

## 2.0.1

### Patch Changes

- 31904ab: `match()` runs in linear time on routes that hold several params in one segment, such as `/{name}.{ext}`, `/{slug}-{id}` or `/{*path}.{ext}`. On such a route, the regex used to try every split of the segment, so a crafted path could take seconds or more to match (ReDoS). Matches and params are unchanged, and these routes match ordinary paths about as fast as before.

## 2.0.0

### Major Changes

- 926a678: `compile()` and `match()` check constraint params and look up constraints once, when the route is created.
  - Invalid constraint params, such as `{id:range(a,b)}` or `{id:int(5)}`, throw `invalid-constraint` when the route is created, with the same message as before. Before, the route was created and the error was thrown by the first call that checked a value, or never for an optional param that was never given. `validateRoute()` is unchanged.
  - A route keeps the constraints it was created with. Registering, replacing or unregistering a constraint afterwards no longer changes routes that already exist, so register custom constraints before creating the routes that use them.
  - A constraint that is not registered when the route is created throws `unknown-constraint` at once, as strict `match()` already did. `compile()` keeps its message, and `match()` uses the strict-mode message in both modes. Before, `compile()` threw it only when a value was given, and non-strict `match()` never matched a path that had a value for the param.
  - Routes with constraints match and build faster, since no constraint lookup runs per call.

- 51ef7fc: `PathKitError` is named `'PathKitError'`: `error.name`, `String(error)` and the first line of its stack read `PathKitError: ...` instead of `Error: ...`. Messages, codes and `instanceof` checks are unchanged. Where `instanceof` fails, as when an app loads both the ES module and the CommonJS build, `error.name === 'PathKitError'` and `error.code` still recognize pathkit errors.
- 1e3d1bf: `minlength` and `maxlength` no longer let a param span slashes in a non-strict `match()`. Their match pattern was `.*`, so `match('/u/{name:minlength(3)}')('/u/abc/def')` matched with `name: 'abc/def'`, while strict mode did not match. They now bring no pattern of their own: the param matches one segment, or the pattern of another constraint, such as `{sha:hex:minlength(7)}`. The `.*` pattern also let a `maxlength` param match an empty value, so `match('/u/{name:maxlength(5)}')('/u/')` matched with `name: ''`. It no longer matches, as in strict mode.
- 1e3d1bf: Numeric constraints take numbers written as plain digits only, in `compile()` and strict `match()` as in their match patterns, so every path `compile()` builds is one `match()` accepts.
  - `int` rejects non-integers such as `3.14` and `'1.5'`, integers written in other forms such as `'1e3'`, `'0x10'`, `' 42'` and `'+5'`, numbers from `1e21` on (which print as `1e+21`), and `true`. `compile('/users/{id:int}')` used to build `/users/3.14` and `/users/0x10`.
  - `min`, `max` and `range` reject other forms such as `'0x10'`, `'1e3'`, `'5.'`, `' 3'` and `Infinity`, numbers that print in exponent form, and booleans. `compile('/a/{n:min(1)}')` used to build `/a/0x10` and `/a/Infinity`, which `match()` rejects.
  - `int`, `min`, `max` and `range` reject an empty value, as `decimal` did: `match('/x/{n:regex(\\d*):int}')('/x/')` no longer matches with `n: ''`, and a strict `match('/x/{*n:int}')` throws for `/x/`. Optional params with an empty value are not checked by their constraints.
  - These values throw `constraint-violation` with `must be an integer written as plain digits (like 42 or -7)` or `must be a number written as plain digits (like 42 or -1.5)`. `decimal`, which already rejected them, now uses the second message for them instead of `must be a decimal number`. Values that are not numbers at all keep their previous messages.

  Plain digits are the only form that `Number()`, `parseInt()`, `parseFloat()` and `BigInt()` read the same way. For hex IDs, use the new `hex` constraint.

- 194333e: `match()` leaves optional params that did not match out of `params`, as `JSON.stringify` would, instead of returning them as `undefined`. Matching `/search/{term?}` against `/search` now returns `params: {}` (before: `{ term: undefined }`), so `'term' in params` is `false` and `Object.keys(params)` no longer lists it. Reading `params.term` still gives `undefined`.
- 65d69fe: `match()` matches the text before an optional param as written, as `compile()` writes it, so it matches every path `compile()` builds from such a route. Only a delimiter before an optional param is still left out with it.
  - `match('/users{id?}')` matches `/users` and `/users42`. It used to reject `/users` and match `/user`.
  - `match('/file.{ext?}')` matches `/file.` and `/file.js`, the paths `compile()` builds, and no longer matches `/file`. `match('/search-{term?}')` likewise matches `/search-` and no longer matches `/search`.

- 95e2156: `compile()` and `match()` infer param types from a literal route, so unknown, missing and wrongly typed params are type errors.
  - `compile('/users/{id:int}')` accepts `{ id: 42 }` and `{ id: '42' }`, and rejects `{ userId: 42 }`, `{ id: true }`, `{}` and a call without params. The params argument is optional only when every param is optional.
  - Accepted values by constraint: ``number | `${number}` `` for `int`, `decimal`, `min`, `max` and `range`; `string` for `uuid` and `hex`; the listed values for `list(a|b)`, plus the number or boolean that prints as a listed value (`12` for `12`, none for `01`). Other constraints, and constraints passed in the `constraints` option, keep `string | number | boolean`. Wildcards also accept arrays, and optional params also accept `null` and `undefined`. Non-wildcard params no longer accept arrays in the types; the runtime still joins them.
  - `match()` results expose only the declared params, typed `` `${number}` `` for `int`, `decimal`, `min`, `max` and `range` (so matched params can be passed back to `compile()`), a list param's values, `string[]` for wildcards with `wildcardFormat: 'array'`, and `string` otherwise. Optional params are optional keys.
  - A malformed literal route, such as `'/users/{id'` or a repeated param name, is a type error.
  - Routes typed as `string` keep the previous loose types. In generic code, widen a generic route to `string`, for example `compile(route as string)`.
  - New exported types: `RouteParams`, `RouteParam`, `InferCompileParams`, `InferMatchParams` and `CompileParams`. `MatchResult` is now exported from the main entry and takes the params type as an optional argument.

  Runtime validation still applies: ranges, integers, number formats, UUIDs, hex digits, lengths and regex constraints are checked when a path is built or matched.

### Minor Changes

- 194333e: Constraints can implement an optional `prepare(params)` that parses the constraint params once and returns a `(value) => boolean` test. `match()` and `compile()` prepare each route's constraints when the route is created and call the test instead of the constraint, so a value that fails a constraint in a non-strict match is rejected without building an error. For params that pass `verify`, the test must return `true` exactly when calling the constraint would not throw. All built-in constraints implement `prepare`; constraints without it work as before.
- 1e3d1bf: New built-in constraints:
  - `hex` matches hexadecimal digits in either case (`[0-9a-fA-F]+`), for hashes, ObjectIds and colors. The value never includes a `0x` prefix; write it in the route, as in `/tx/0x{hash:hex}`. It takes strings only, since `compile()` would print the number `255` as `'255'`, which reads as `0x255`; its params are typed `string`.
  - `length(n)` checks that a value has exactly `n` characters, as in `{id:hex:length(24)}` for a MongoDB ObjectId. Like `minlength` and `maxlength`, it brings no pattern of its own.

### Patch Changes

- 57b42dd: TypeScript projects that compile to CommonJS with `moduleResolution` set to `node16` or `nodenext` can import pathkit. `require` now resolves to `.d.cts` types; before, it resolved to the `.d.ts` types, which describe ES modules in this package, and TypeScript reported error TS1479.
- 65d69fe: `match()` handles a `delimiter` that is not one character long:
  - With a longer delimiter such as `'::'`, `match('a::{id}', { delimiter: '::' })` matches `a::b`, which `compile()` builds. It used to require a trailing `:`. A param value may contain part of the delimiter, such as `b:c`, but not end with it.
  - With an empty delimiter, a route no longer makes its last character optional: `match('/users', { delimiter: '' })` no longer matches `/user`.

- 1e3d1bf: An empty value of an optional param counts as not set, so its constraints are not checked, as they never were for params without constraints.
  - `compile()` leaves out an optional param given `''` or an array that joins to `''`: `compile('/page/{id:uuid?}')({ id: '' })` now builds `/page` instead of throwing. A custom `encode` function still receives the empty value.
  - `match()` leaves out an optional param with constraints that matched empty text, as a wildcard can in strict mode: `match('/posts/{*page:decimal?}', { strict: true })('/posts/')` now matches with `params: {}` instead of throwing, and `{*page:int?}` no longer gives `page: ''`, which its `` `${number}` `` type does not allow.

- 194333e: Faster matching, path building and route setup. Measured against 1.1.0 on Node 22: matching is 1.2x to 3.8x faster, building paths 1.5x to 7.9x faster, creating a matcher or builder 1.3x to 1.8x faster, and a match rejected by a constraint's validation about 70x faster. A path rejected by a constraint's pattern is rejected as fast as before. Against path-to-regexp 9.0.1, every benchmark row is faster on Node 22, and every row but matching with a custom delimiter, which runs at parity, on Node 20.
- 51ef7fc: Correct typos in three error messages:
  - `regex`: `failed to match the regular expression [a-z]+'` loses its stray `'`.
  - `minlength` and `maxlength`: `must have min legth of 3 chars` reads `must have a min length of 3 chars` (and `a max length` for `maxlength`).
  - `minlength` and `maxlength` params: `requires a value greather or equal to 1` reads `requires a value greater than or equal to 1`.

- 17233fc: The published build is now minified. Exported functions and classes keep their names, so `fn.name`, `PathKitError` in logs and stack frames read as before. Gzipped, the ESM build takes 7.7 KB (1.1.0: 7.2 KB), including the new `hex` and `length` constraints.
- 1e3d1bf: `range` matches negative values in a non-strict `match()`: `match('/t/{n:range(-20,40)}')('/t/-5')` used to fail, although `compile()` built that path and strict mode matched it.
- 9e86127: Document the v2 changes in the README: a type inference section, benchmark results against `path-to-regexp` on Node 20 and 22, and a migration guide from v1. The `prepare()` constraint hook, constraint checks at route creation and the `MatchResult` params argument are documented where they apply.
- 60511df: An option given as `undefined`, such as `match(route, { trailing: config.trailing })`, keeps its default. Before, it replaced the default: `trailing: undefined` turned trailing delimiters off, `prune: undefined` turned pruning off, and `delimiter: undefined` made `compile()` throw a `TypeError` and `match()` never match. The option types now accept `undefined` also with `exactOptionalPropertyTypes`.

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
