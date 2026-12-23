# Type Inference

`compile()` and `match()` read a literal route and type their params from it, so no interface has to be written by hand. The route stays the single source of truth for both the types and the runtime validation.

- [Building Paths](#building-paths)
- [Matching Paths](#matching-paths)
- [Invalid Routes](#invalid-routes)
- [Dynamic Routes](#dynamic-routes)
- [Runtime Validation](#runtime-validation)
- [Utility Types](#utility-types)

---

## Building Paths

```ts
import { compile } from '@cookbook/pathkit';

const toUser = compile('/users/{id:int}');

toUser({ id: 42 }); // OK
toUser({ id: '42' }); // OK
toUser({ userId: 42 }); // Type error: 'userId' is not a param of the route
toUser({ id: true }); // Type error: an int param takes a number
toUser({}); // Type error: 'id' is missing
toUser(); // Type error: the route has a required param
```

The params argument is optional only when every param of the route is optional.

Each param accepts:

| Route param                                                                        | Accepted value                                                                   |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `{id}`                                                                             | `string \| number \| boolean`                                                    |
| `{id:int}`, `{price:decimal}`, `{n:min(1)}`, `{n:range(1,9)}`                      | `` number \| `${number}` ``                                                      |
| `{id:uuid}`, `{hash:hex}`                                                          | `string`                                                                         |
| `{page:list(home\|dashboard)}`                                                     | `'home' \| 'dashboard'`                                                          |
| `{slug:regex(...)}`, `{slug:minlength(3)}`, `{code:length(6)}`, custom constraints | `string \| number \| boolean`                                                    |
| `{*path}`                                                                          | what the param accepts without `*`, or an array of `string \| number \| boolean` |
| `{name?}`, `{*path?}`                                                              | an optional key that also accepts `null` and `undefined`                         |

`max` works like `min`. Chained constraints, such as `{id:int:range(1,100)}`, accept only what every one of them accepts. A `list` value also accepts the number or boolean that prints as it: `{n:list(1|2)}` accepts `1`, `2`, `'1'` and `'2'`, while `{m:list(01|02)}` accepts only `'01'` and `'02'`, since `1` prints as `1`.

A longer route:

```ts
const toProduct = compile(
  '/stores/{storeId:int}/products/{productId:uuid}/{view:list(summary|details)?}',
);

// toProduct takes:
// {
//   storeId: number | `${number}`;
//   productId: string;
//   view?: 'summary' | 'details' | null | undefined;
// }
```

## Matching Paths

Match results expose only the params of the route:

```ts
import { match } from '@cookbook/pathkit';

const matchUser = match('/users/{id:int}');
const result = matchUser('/users/42');

if (result.match) {
  result.params.id; // `${number}`
  result.params.nonexistent; // Type error
}
```

Matched values are the text from the path. A numeric param (`int`, `decimal`, `min`, `max`, `range`) gives `` `${number}` ``, which is still a string, and other params give a `string`. Optional params are optional keys (`{ term?: string }`), a `list` param gives one of its values, and a wildcard gives a `string`, or a `string[]` with `wildcardFormat: 'array'`:

```ts
const matchFile = match('/files/{*path}', { wildcardFormat: 'array' });
const file = matchFile('/files/a/b');

if (file.match) {
  file.params.path; // string[]
}
```

Since numeric params are typed as numeric text, matched params can build a path again:

```ts
const route = '/projects/{projectId:int}/issues/{issueId:int}';
const issue = match(route)('/projects/12/issues/99');

if (issue.match) {
  compile(route)(issue.params); // '/projects/12/issues/99'
}
```

## Invalid Routes

A literal route that cannot be parsed, such as an unclosed brace or a repeated param name, is a type error where it is written:

```ts
compile('/users/{id');
// Type error: not assignable to "Invalid route pattern: /users/{id"
```

## Dynamic Routes

A route typed as `string` keeps the loose types: `CompileParams` for `compile()` and `MatchedParam` for `match()`.

```ts
const route: string = loadRoute();

const toPath = compile(route); // (params?: CompileParams) => string
```

A generic route cannot be checked until it is known, so pass it as `string`:

```ts
const createBuilder = <Route extends string>(route: Route) => compile(route as string);
```

## Runtime Validation

Types check what a value is, and the runtime checks what it holds. Ranges, integers, number formats, UUID and hex formats, lengths and regular expressions are still validated when a path is built or matched:

```ts
const toUser = compile('/users/{id:int:range(1,100)}');

toUser({ id: 999 }); // Type-checks, throws: out of range
toUser({ id: 3.14 }); // Type-checks, throws: not an integer
toUser({ id: '1e3' }); // Type-checks, throws: not written as plain digits
```

| Validation                                                | Types          | Runtime                    |
| --------------------------------------------------------- | -------------- | -------------------------- |
| Unknown param names                                       | Yes            | No, extra keys are ignored |
| Required and optional params                              | Yes            | Yes                        |
| Base types (number, string)                               | Yes            | Yes                        |
| List values                                               | Yes            | Yes                        |
| Numeric ranges                                            | No             | Yes                        |
| Integers                                                  | No             | Yes                        |
| Numbers written as plain digits                           | No             | Yes                        |
| UUID and hex formats                                      | No             | Yes                        |
| Lengths                                                   | No             | Yes                        |
| Regular expressions                                       | No             | Yes                        |
| Constraints from the registry or the `constraints` option | Base type only | Yes                        |

A constraint passed in the `constraints` option keeps the base type `string | number | boolean`, even when it shares a name with a built-in one, since it can accept anything.

## Utility Types

Libraries built on pathkit can reuse its route parser instead of writing their own:

```ts
import type { InferCompileParams, InferMatchParams, RouteParams } from '@cookbook/pathkit';

type ProductParams = InferCompileParams<'/stores/{storeId:int}/{view:list(summary|details)?}'>;
// { storeId: number | `${number}`; view?: 'summary' | 'details' | null | undefined }

type FileParams = InferMatchParams<'/files/{*path}', { wildcardFormat: 'array' }>;
// { path: string[] }

type Params = RouteParams<'/users/{id:int}/{*rest?}'>;
// [
//   { name: 'id'; optional: false; wildcard: false; constraints: [{ type: 'int'; params: '' }] },
//   { name: 'rest'; optional: true; wildcard: true; constraints: [] },
// ]
```

Inference costs about 70 type instantiations for a route with one param and about 200 for a route with two constrained params. On 200 typical routes it adds about 0.1 s to a type check.
