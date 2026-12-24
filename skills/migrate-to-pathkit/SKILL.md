---
name: migrate-to-pathkit
description: Migrate code that calls path-to-regexp (v6, v8 or v9) to @cookbook/pathkit, keeping each call site's behavior. Use when asked to replace path-to-regexp with pathkit, or to convert path-to-regexp routes, match() calls or compile() calls to pathkit.
---

# Migrate from path-to-regexp to pathkit

pathkit is not a drop-in replacement for `path-to-regexp`: routes use another syntax, and some defaults and results differ. Convert each call site so it behaves as before, and report what cannot be kept instead of working around it.

## Scope

- Convert only code that imports `path-to-regexp` itself. Routes given to a framework, such as Express, Koa or Fastify, use that framework's syntax: leave them alone.
- This skill covers `path-to-regexp` v6, v8 and v9. Read the installed version from the lockfile. For any other version, stop and ask.

## Steps

1. List every `import` or `require` of `path-to-regexp`, and what each file calls from it.
2. Add `@cookbook/pathkit` as a dependency. Keep `path-to-regexp` until the end.
3. Convert each call site with the sections below.
4. Check parity while both packages are installed: for each converted route, run the old and the new call on the paths from the tests and fixtures, plus a trailing slash, an empty segment, percent-encoded text and, for a segment with several params, a path with the text between them twice. Compare the results.
5. Run the type check and the tests. Remove `path-to-regexp` once nothing imports it.

## Routes

| v8 and v9             | v6                        | pathkit                                        |
| --------------------- | ------------------------- | ---------------------------------------------- |
| `/users/:id`          | `/users/:id`              | `/users/{id}`                                  |
| `/users{/:id}`        | `/users/:id?`             | `/users/{id?}`                                 |
| `/users{/:id}/delete` | `/users/:id?/delete`      | `/users/{id?}/delete`                          |
| `/files/*path`        | `/files/:path+`           | `/files/{*path}`                               |
| `/files{/*path}`      | `/files/:path*`           | `/files/{*path?}`                              |
| Not supported         | `/users/:id(\d+)`         | `/users/{id:regex(\d+)}`                       |
| Not supported         | `/:type(home\|dashboard)` | `/{type:list(home\|dashboard)}`                |
| `/file{.:ext}`        | `/file{.:ext}?`           | No single route: use `/file` and `/file.{ext}` |

In a JavaScript string, write each backslash twice: `'/users/{id:regex(\\d+)}'`.

- pathkit reads `:id` and `*path` as literal text and does not throw. After converting, search the route strings for any `:name` or `*name` left over.
- A param name must be a JavaScript identifier. Rename names such as `:"user-id"`, and the code that reads them.
- To keep `(\d+)`, use `regex(\d+)`. `{id:int}` also accepts a minus sign, as in `-7`.
- `/files/{*path}` also matches `/files/`, with `path: ''`. `/files/*path` does not. Where that matters, treat an empty `path` as no match.
- With several params in one segment, v6, v8 and pathkit give the first param as much text as they can, and v9 gives it to the last. On `/file.tar.gz`, v9's `/:name.:ext` gives `file` and `tar.gz`, and pathkit's `/{name}.{ext}` gives `file.tar` and `gz`. To keep v9's split, limit the first param: `/{name:regex([^.]+)}.{ext}`.
- For an array of routes, create one matcher per route and try them in order.
- For `/file{.:ext}`, create matchers for `/file` and `/file.{ext}` and try both.

## Options

- `decode` in `match()`: v8 and v9 decode with `decodeURIComponent` by default, so pass `decode: true`. If the code passed `decode: false`, pass nothing. v6 decodes nothing by default. A custom `(value: string) => string` function can be passed as it is.
- `encode` in `compile()`: v8 and v9 encode with `encodeURIComponent` by default, so pass `encode: true`. v6 encodes nothing by default. A custom function that reads its second argument, the token, as v6 allows, must be rewritten to take the value only.
- v6's `strict: true` is pathkit's `trailing: false`. Do not pass pathkit's `strict` for it: that option makes `match()` throw constraint errors, and it splits the path without constraint patterns.
- `trailing`, `sensitive`, `end` and `delimiter` keep their names and the defaults of v8 and v9. v6's default delimiter is `/#?`, so its params do not match `#` or `?`, while pathkit's do. Pass pathnames only.
- Wildcard values are arrays in `path-to-regexp` and strings in pathkit. Pass `wildcardFormat: 'array'` where the code reads an array. With `decode: true`, each segment is then decoded on its own, as in v8 and v9.
- v6's `start`, `endsWith`, `prefixes` and `validate` have no equivalent. Report the call sites that use them.

## Match results

- When a path does not match, `path-to-regexp` returns `false`. pathkit returns `{ match: false, params: null }`, which is truthy. Rewrite every check of the result itself, such as `if (result)`, `if (!result)`, `result && ...` and `result ? ... : ...`, to check `result.match`. Missing one of these is the most common migration bug.
- v6's `index` has no equivalent.
- pathkit's `match()` takes the route string as its type argument and types the params from the route. Remove type arguments such as `match<{ id: string }>(...)`.

## Building paths

- `compile()` takes numbers and booleans as well as strings, and a wildcard takes an array or a string.
- `path-to-regexp` keeps the route's delimiters as they are. pathkit's default, `prune: 'all'`, removes trailing and repeated ones. Keep the default, except for a route that ends with a delimiter, such as `/users/:id/`: pass `prune: 'duplication'` there. A route with a doubled delimiter, such as `/a//:id`, builds differently either way: report it.
- A missing param throws a `PathKitError` with code `missing-param`, where `path-to-regexp` throws a `TypeError`.

## Errors

`path-to-regexp` throws a `TypeError`, or from v8.3 on a `PathError` for an invalid route. pathkit throws a `PathKitError`, exported by `@cookbook/pathkit`, with a `code` such as `invalid-pattern`, `missing-param` or `constraint-violation`. Update `catch` blocks that check the error type.

## Not available

pathkit has no `pathToRegexp()`, no `parse()` or `stringify()` (its `tokenize()` returns segments in another shape), none of v6's `tokensToFunction()`, `tokensToRegexp()` and `regexpToFunction()`, and no way to write a literal `{` in a route. Report each call site that needs one of these, and do not build a replacement unless asked.

## Reference

The full guide, with the reasons behind each difference: https://github.com/the-cookbook/pathkit/blob/main/docs/migrating-from-path-to-regexp.md
