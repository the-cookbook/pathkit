# match()

Matches a route pattern against a path.

By default, `match()` is router-safe: constraint validation failures return a failed match instead of throwing. This makes it suitable for trying multiple route candidates.

Use `strict: true` when you want constraint validation errors to be thrown for debugging or development tooling. Strict mode also leaves constraint patterns out when it splits the path, so a route can match different paths (see [Strict Match](#strict-match)).

Successful matches include the consumed `path`. For exact matches, this is the full matched path. For prefix matches with `end: false`, this is only the consumed prefix. This is useful for router-style integrations where a matched prefix must be stripped before continuing to nested middleware or child routes.

- [Signature](#signature)
- [Example](#example)
- [Failed Match](#failed-match)
- [Strict Match](#strict-match)
- [Optional Parameters](#optional-parameters)
- [Wildcards](#wildcards)
- [Match Options](#match-options)
  - [delimiter](#delimiter)
  - [trailing](#trailing)
  - [strict](#strict)
  - [sensitive](#sensitive)
  - [end](#end)
  - [wildcardFormat](#wildcardformat)
  - [decode](#decode)
  - [constraints](#constraints)

---

## Signature

```ts
type DecodeParam = (value: string) => string;

type WildcardFormat = 'string' | 'array';

interface MatchOptions {
  delimiter?: string;
  trailing?: boolean;
  strict?: boolean;
  sensitive?: boolean;
  end?: boolean;
  wildcardFormat?: WildcardFormat;
  decode?: boolean | DecodeParam;
}

interface ConstraintOptions {
  constraints?: Readonly<Record<string, ConstraintValidation>>;
}

type MatchedParam = Record<string, string | string[] | null | undefined>;

type MatchResult<Params = MatchedParam> =
  | {
      match: true;
      path: string;
      params: Params;
    }
  | {
      match: false;
      params: null;
    };

// Simplified
declare const match: <Route extends string, Options extends MatchOptions & ConstraintOptions>(
  route: Route,
  options?: Options,
) => (path: string) => MatchResult<InferMatchParams<Route, Options>>;
```

The params type is inferred from a literal route (see [Type Inference](type-inference.md)). A route typed as `string` gives `MatchedParam`.

## Example

```ts
import { match } from '@cookbook/pathkit';

const matcher = match('/users/{id:int}');

matcher('/users/42');
```

Returns:

```ts
{
  match: true,
  path: '/users/42',
  params: {
    id: '42',
  },
}
```

---

## Failed Match

```ts
matcher('/users/abc');
```

Returns:

```ts
{
  match: false,
  params: null,
}
```

---

## Strict Match

By default, invalid constrained values return a failed match:

```ts
const matcher = match('/users/{id:int}');

matcher('/users/abc');
```

Returns:

```ts
{
  match: false,
  params: null,
}
```

Enable `strict` mode to throw constraint validation errors:

```ts
const strictMatcher = match('/users/{id:int}', {
  strict: true,
});

strictMatcher('/users/abc');
```

Throws:

```txt
[Constraint] Parameter "id" must be a number, instead got 'string'
```

This is useful for development tools, tests, debugging, and cases where an invalid constrained value should be treated as an application error instead of a non-match.

Strict mode does not use constraint patterns to find where a value ends. Each param is split as if it had no constraints, within one segment or across segments for a wildcard, and its constraints then check the value and throw. Where a constraint pattern decides the split, the two modes differ:

```ts
match('/{id:int}-{slug}')('/12-ab-cd');
// { match: true, path: '/12-ab-cd', params: { id: '12', slug: 'ab-cd' } }

match('/{id:int}-{slug}', { strict: true })('/12-ab-cd');
// throws: [Constraint] Parameter "id" must be a number, instead got 'string'
```

Without the `int` pattern, `id` takes `12-ab`, which `int` rejects.

---

## Optional Parameters

```ts
const matcher = match('/search/{term?}');

matcher('/search');
```

Returns:

```ts
{
  match: true,
  path: '/search',
  params: {},
}
```

Optional parameters that did not match are left out of `params`, as `JSON.stringify` would leave out an `undefined` value. Their type is an optional key: `{ term?: string }`. An optional param with constraints that matched empty text, as a wildcard can in strict mode, is left out too, and its constraints are not checked.

Optional parameters next to a previous literal delimiter may be omitted cleanly:

```ts
match('/product/{slug?}')('/product');
```

Returns:

```ts
{
  match: true,
  path: '/product',
  params: {},
}
```

Only the delimiter is left out with an optional parameter, as `compile()` leaves it out. Any other text before it is matched as written, so a route matches the paths `compile()` builds from it:

```ts
match('/users{id?}')('/users'); // matches, params: {}
match('/users{id?}')('/users42'); // matches, params: { id: '42' }
match('/file.{ext?}')('/file.'); // matches, params: {}
match('/file.{ext?}')('/file'); // no match
```

---

## Wildcards

```ts
const matcher = match('/files/{*path}');

matcher('/files/users/john/avatar.png');
```

Returns:

```ts
{
  match: true,
  path: '/files/users/john/avatar.png',
  params: {
    path: 'users/john/avatar.png',
  },
}
```

Use `wildcardFormat: 'array'` to return wildcard values as path segments:

```ts
const matcher = match('/files/{*path}', {
  wildcardFormat: 'array',
});

matcher('/files/users/john/avatar.png');
```

Returns:

```ts
{
  match: true,
  path: '/files/users/john/avatar.png',
  params: {
    path: ['users', 'john', 'avatar.png'],
  },
}
```

---

## Match Options

### delimiter

Supports non-slash route styles.

```ts
const matcher = match('.users.{id}', {
  delimiter: '.',
});

matcher('.users.10');
```

Returns:

```ts
{
  match: true,
  path: '.users.10',
  params: {
    id: '10',
  },
}
```

A delimiter can be longer than one character. A param value can then contain part of it, but not end with it: with `delimiter: '::'`, `match('a::{id}')` matches `a::b:c` with `id: 'b:c'`. An empty delimiter makes the route match as written, with no trailing delimiter.

The delimiter is also used when splitting wildcard params with `wildcardFormat: 'array'`.

```ts
const matcher = match('.files.{*path}', {
  delimiter: '.',
  wildcardFormat: 'array',
});

matcher('.files.docs.guides.readme');
```

Returns:

```ts
{
  match: true,
  path: '.files.docs.guides.readme',
  params: {
    path: ['docs', 'guides', 'readme'],
  },
}
```

---

### trailing

Controls trailing delimiter matching.

Default:

```ts
trailing: true;
```

When `trailing` is enabled, a final delimiter is accepted:

```ts
match('/hello/{name}')('/hello/world/');
```

Returns:

```ts
{
  match: true,
  path: '/hello/world/',
  params: {
    name: 'world',
  },
}
```

When `trailing` is disabled, the same path fails:

```ts
match('/hello/{name}', {
  trailing: false,
})('/hello/world/');
```

Returns:

```ts
{
  match: false,
  params: null,
}
```

`trailing` only controls a final delimiter. It does not allow extra path segments.

---

### strict

Controls whether constraint validation errors are thrown. Strict mode does not use constraint patterns to split the path: see [Strict Match](#strict-match).

Default:

```ts
strict: false;
```

When `strict` is disabled, constraint validation failures return:

```ts
{
  match: false,
  params: null,
}
```

When `strict` is enabled, constraint validation failures are thrown:

```ts
match('/users/{id:int}', {
  strict: true,
})('/users/abc');
```

Throws:

```txt
[Constraint] Parameter "id" must be a number, instead got 'string'
```

---

### sensitive

Controls case-sensitive matching.

Default:

```ts
sensitive: false;
```

By default, matching is case-insensitive:

```ts
match('/Users/{id}')('/users/42');
```

Returns:

```ts
{
  match: true,
  path: '/users/42',
  params: {
    id: '42',
  },
}
```

Enable `sensitive` to require exact casing:

```ts
match('/Users/{id}', {
  sensitive: true,
})('/users/42');
```

Returns:

```ts
{
  match: false,
  params: null,
}
```

`sensitive` applies to the whole route regex, constraint patterns included. Each constraint then checks the value as it appears in the path, and the built-in checks compare exactly. With the default `sensitive: false`, `{role:list(admin|member)}` matches `/admin` but not `/ADMIN`, and `uuid` rejects uppercase letters. `hex` accepts both cases. A custom constraint's check decides for itself.

Because a constraint pattern ignores case while its check does not, a param followed by another param in the same segment can miss a path. `match('/{a:regex([a-z]+)}{b}')('/abCD')` fails: the pattern splits at `abC`, which the check rejects. With `sensitive: true`, it matches with `a: 'ab'` and `b: 'CD'`.

---

### end

Controls whether matching must cover the full pathname or may stop at a path segment boundary.

Default:

```ts
end: true;
```

When `end` is enabled, the route must match the complete path:

```ts
match('/api')('/api/users');
```

Returns:

```ts
{
  match: false,
  params: null,
}
```

When `end` is disabled, the route can match a path prefix:

```ts
match('/api', {
  end: false,
})('/api/users');
```

Returns:

```ts
{
  match: true,
  path: '/api',
  params: {},
}
```

Prefix matching respects route delimiter boundaries:

```ts
match('/api', {
  end: false,
})('/apix/users');
```

Returns:

```ts
{
  match: false,
  params: null,
}
```

This is useful for middleware mounting and nested router integrations.

---

### wildcardFormat

Controls whether wildcard params are returned as a single string or as an array of segments.

Default:

```ts
wildcardFormat: 'string';
```

String output:

```ts
match('/files/{*path}')('/files/docs/guides/readme');
```

Returns:

```ts
{
  match: true,
  path: '/files/docs/guides/readme',
  params: {
    path: 'docs/guides/readme',
  },
}
```

Array output:

```ts
match('/files/{*path}', {
  wildcardFormat: 'array',
})('/files/docs/guides/readme');
```

Returns:

```ts
{
  match: true,
  path: '/files/docs/guides/readme',
  params: {
    path: ['docs', 'guides', 'readme'],
  },
}
```

With a custom delimiter:

```ts
match('.files.{*path}', {
  delimiter: '.',
  wildcardFormat: 'array',
})('.files.docs.guides.readme');
```

Returns:

```ts
{
  match: true,
  path: '.files.docs.guides.readme',
  params: {
    path: ['docs', 'guides', 'readme'],
  },
}
```

---

### decode

Controls whether matched params are decoded.

Default:

```ts
decode: false;
```

By default, params are returned exactly as captured from the path:

```ts
match('/hello/{name}')('/hello/John%20Doe');
```

Returns:

```ts
{
  match: true,
  path: '/hello/John%20Doe',
  params: {
    name: 'John%20Doe',
  },
}
```

Use `decode: true` to decode params with `decodeURIComponent`:

```ts
match('/hello/{name}', {
  decode: true,
})('/hello/John%20Doe');
```

Returns:

```ts
{
  match: true,
  path: '/hello/John%20Doe',
  params: {
    name: 'John Doe',
  },
}
```

Use a custom decoder function for framework-specific behavior:

```ts
match('/hello/{name}', {
  decode: (value) => value.replaceAll('-', ' '),
})('/hello/John-Doe');
```

Returns:

```ts
{
  match: true,
  path: '/hello/John-Doe',
  params: {
    name: 'John Doe',
  },
}
```

When `wildcardFormat: 'array'` is used, wildcard values are split first and decoded segment by segment. This preserves encoded delimiters inside a segment.

```ts
match('/files/{*path}', {
  decode: true,
  wildcardFormat: 'array',
})('/files/a%2Fb/c%20d');
```

Returns:

```ts
{
  match: true,
  path: '/files/a%2Fb/c%20d',
  params: {
    path: ['a/b', 'c d'],
  },
}
```

Decode errors are thrown and are not converted into failed matches, even when `strict` is disabled.

To build paths that decode back to the same values, use the `compile()` [`encode: true`](compile.md#encode) option.

---

### constraints

Provides constraints for this matcher only, without registering them globally. Their patterns are part of the generated regular expression, except with `strict: true`, and their checks validate the values.

```ts
const matcher = match('/page/{n:even}', {
  constraints: { even },
});

matcher('/page/2');

// { match: true, path: '/page/2', params: { n: '2' } }
```

See [Scoped Constraints](custom-constraints.md#scoped-constraints).
