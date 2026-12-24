# Migrating from `path-to-regexp`

pathkit is not a drop-in replacement for `path-to-regexp`: routes use a different syntax, and some defaults and results differ. This guide covers `path-to-regexp` v8 and v9, which use the same route syntax, and v6, the last version with `:id?` and inline patterns. The tables show routes as route text: in a JavaScript string, write each backslash twice, as in `'/users/{id:regex(\\d+)}'`.

A coding agent can do the migration with the [`migrate-to-pathkit`](../skills/migrate-to-pathkit/SKILL.md) skill, which follows this guide. Install it with the [`skills`](https://github.com/vercel-labs/skills) CLI:

```bash
npx skills add the-cookbook/pathkit --skill migrate-to-pathkit
```

- [Converting Routes](#converting-routes)
- [Converting Options](#converting-options)
- [Checking a Match](#checking-a-match)
- [Building Paths From Params](#building-paths-from-params)
- [Error Types](#error-types)
- [Different Splits in `path-to-regexp` v9](#different-splits-in-path-to-regexp-v9)
- [Not Available in pathkit](#not-available-in-pathkit)

---

## Converting Routes

| `path-to-regexp` v8 and v9 | `path-to-regexp` v6       | pathkit                                                      |
| -------------------------- | ------------------------- | ------------------------------------------------------------ |
| `/users/:id`               | `/users/:id`              | `/users/{id}`                                                |
| `/users{/:id}`             | `/users/:id?`             | `/users/{id?}`                                               |
| `/users{/:id}/delete`      | `/users/:id?/delete`      | `/users/{id?}/delete`                                        |
| `/files/*path`             | `/files/:path+`           | `/files/{*path}`                                             |
| `/files{/*path}`           | `/files/:path*`           | `/files/{*path?}`                                            |
| Not supported              | `/users/:id(\d+)`         | `/users/{id:regex(\d+)}`                                     |
| Not supported              | `/:type(home\|dashboard)` | `/{type:list(home\|dashboard)}`                              |
| `/:"my-name"`              | Not supported             | Not supported: use a JavaScript identifier, as in `{myName}` |
| `/file{.:ext}`             | `/file{.:ext}?`           | No single route: use `/file` and `/file.{ext}`               |
| `match(['/a', '/b'])`      | `match(['/a', '/b'])`     | One matcher per route                                        |

- A route that was not converted does not throw. pathkit reads `:id` and `*path` as text, so `match('/users/:id')` matches only the path `/users/:id`.
- `{id:int}` is close to `regex(\d+)`, but it also accepts a minus sign, as in `-7`, and types the param as `` `${number}` ``.
- `/files/{*path}` also matches `/files/`, with `path: ''`. `/files/*path` does not.
- `/file.{ext?}` is not `/file{.:ext}`: it matches `/file.` and `/file.json`, but not `/file`, because only a delimiter is left out with an optional param (see [Optional Parameters](match.md#optional-parameters)).

## Converting Options

| `path-to-regexp`                                                                  | pathkit                                                                   |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `decode`: `decodeURIComponent` by default in v8 and v9, none in v6                | `decode: false` by default. Pass `decode: true` to decode as v8 and v9 do |
| `encode` in `compile()`: `encodeURIComponent` by default in v8 and v9, none in v6 | `encode: false` by default. Pass `encode: true` to encode as v8 and v9 do |
| `trailing` in v8 and v9, `strict` in v6                                           | `trailing`, `true` by default. v6's `strict: true` is `trailing: false`   |
| `sensitive`, `end` and `delimiter`                                                | Same names, with the defaults of v8 and v9                                |
| Wildcard values are arrays                                                        | Strings by default. Pass `wildcardFormat: 'array'` for arrays             |
| v6's `start`, `endsWith`, `prefixes` and `validate`                               | No equivalent                                                             |

pathkit's `strict` option is not v6's: it makes `match()` throw constraint errors instead of returning a failed match, and it splits the path without constraint patterns (see [strict](match.md#strict)).

With `decode: true` and `wildcardFormat: 'array'`, wildcard values are split, then decoded segment by segment, as in v8 and v9: `/files/a%2Fb/c` gives `path: ['a/b', 'c']`.

## Checking a Match

`path-to-regexp` returns `false` when a path does not match. pathkit returns `{ match: false, params: null }`, an object, so a truthiness check always passes. Check `match` instead:

```ts
// path-to-regexp
const result = matchUser(path);

if (result) {
  console.log(result.params);
}
```

```ts
// pathkit
const result = matchUser(path);

if (result.match) {
  console.log(result.params);
}
```

A successful match has `match: true`, `path` and `params`. It has no `index`, which v6 returned.

## Building Paths From Params

- `compile()` takes numbers and booleans as well as strings. v8 and v9 throw a `TypeError` for them.
- A wildcard takes a string or an array. v8 and v9 take an array only.
- Values are inserted as they are unless you pass `encode: true`. v6 checks each value against the param's pattern by default, so `compile('/users/:id')({ id: 'a/b' })` throws in v6, while pathkit's `compile('/users/{id}')({ id: 'a/b' })` builds `/users/a/b`.
- `compile()` removes repeated and trailing delimiters by default (`prune: 'all'`), so `compile('/users/{id}/')({ id: 1 })` builds `/users/1`, where `path-to-regexp` builds `/users/1/`. Pass `prune: 'duplication'` to keep a trailing delimiter. With `prune: false`, a left-out optional param between two delimiters leaves both: `/users/{id?}/delete` builds `/users//delete` (see [prune](compile.md#prune)).

## Error Types

`path-to-regexp` throws a `TypeError`. From v8.3 on, an invalid route throws a `PathError`, which extends `TypeError`. pathkit throws a `PathKitError` with a `code`, such as `invalid-pattern` or `missing-param` (see [Error Handling](errors.md)).

## Different Splits in `path-to-regexp` v9

When one segment holds several params, the last of them takes as much text as it can in `path-to-regexp` v9, while the first does in pathkit, v8 and v6:

```ts
// path-to-regexp v9
match('/:name.:ext')('/file.tar.gz'); // params: { name: 'file', ext: 'tar.gz' }

// path-to-regexp v6 and v8 give the same params as pathkit
match('/{name}.{ext}')('/file.tar.gz'); // params: { name: 'file.tar', ext: 'gz' }
```

No option changes this. Test such routes with paths that hold the text between the params more than once.

## Not Available in pathkit

- `pathToRegexp()`: pathkit does not expose the regular expression it builds.
- `parse()` and `stringify()`: `tokenize()` returns route segments in its own shape, and there is no `stringify()`.
- v6's `tokensToFunction()`, `tokensToRegexp()` and `regexpToFunction()`.
- An array of routes in one matcher.
- A literal `{` in a route.
