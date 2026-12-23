# `@cookbook/pathkit`

[![npm version](https://img.shields.io/npm/v/@cookbook/pathkit.svg)](https://www.npmjs.com/package/@cookbook/pathkit)
[![npm downloads](https://img.shields.io/npm/dm/@cookbook/pathkit.svg)](https://www.npmjs.com/package/@cookbook/pathkit)
[![Bundle size](https://img.shields.io/bundlejs/size/%40cookbook%2Fpathkit)](https://bundlejs.com/?q=%40cookbook%2Fpathkit)
[![CI](https://github.com/the-cookbook/pathkit/actions/workflows/ci.yml/badge.svg)](https://github.com/the-cookbook/pathkit/actions/workflows/ci.yml)

<div align="center">
  <img src="/assets/pathfox.png" alt="Cookbook Pathkit" style="width:420px;" />
</div>

**One route definition. Typed params. Runtime validation.**

Write a route once and use it both ways: `compile()` builds paths from it and `match()` reads paths with it. TypeScript infers every param from the route string, and constraints such as `int` or `list(admin|member)` check the values at runtime. No dependencies.

```bash
npm install @cookbook/pathkit
```

```ts
import { compile, match } from '@cookbook/pathkit';

const route = '/users/{id:int}/{role:list(admin|member)}';

const buildPath = compile(route);
const matchPath = match(route);

buildPath({ id: 42, role: 'admin' }); // '/users/42/admin'
buildPath({ id: 42, role: 'guest' }); // type error, and a PathKitError at runtime

matchPath('/users/42/admin'); // { match: true, path: '/users/42/admin', params: { id: '42', role: 'admin' } }
matchPath('/users/abc/admin'); // { match: false, params: null }
```

Try it in your browser: [pathkit playground](https://the-cookbook.github.io/pathkit/).

**Why pathkit**

- **Constraints live in the route.** `{id:int}`, `{id:uuid}`, `{page:range(1,100)}`, `{slug:regex([a-z0-9-]+)}` and your own. `path-to-regexp` dropped inline patterns such as `/:id(\d+)` in version 8; pathkit keeps them, with types.
- **Types come from the route string.** Unknown, missing and wrongly typed params are type errors when you build a path, and matched params come back typed.
- **Fast and small.** Faster than `path-to-regexp` 9 on every Node 22 row of the [benchmarks](#performance), 8.6 KB minified and gzipped, ESM and CommonJS.

The syntax follows ASP.NET Core route templates (see [Inspiration](#inspiration)).

---

# Table of Contents

- [Installation](#installation)
- [Inspiration](#inspiration)
- [Comparison with `path-to-regexp`](#comparison-with-path-to-regexp)
- [Features](#features)
- [Performance](#performance)
- [Route Syntax](#route-syntax)
  - [Named Parameters](#named-parameters)
  - [Optional Parameters](#optional-parameters)
  - [Wildcard Parameters](#wildcard-parameters)
  - [Optional Wildcards](#optional-wildcards)
  - [Constraints](#constraints)
  - [Multiple Constraints](#multiple-constraints)
- [Type Inference](#type-inference)
  - [Building Paths](#building-paths)
  - [Matching Paths](#matching-paths)
  - [Invalid Routes](#invalid-routes)
  - [Dynamic Routes](#dynamic-routes)
  - [Runtime Validation](#runtime-validation)
  - [Utility Types](#utility-types)
- [API](#api)
  - [compile()](#compile)
    - [Signature](#signature)
    - [Example](#example)
    - [Optional Parameters](#optional-parameters-1)
    - [Wildcards](#wildcards)
    - [Constraints](#constraints-1)
  - [Compile Options](#compile-options)
    - [delimiter](#delimiter)
    - [prune](#prune)
    - [encode](#encode)
    - [constraints](#constraints-2)
  - [match()](#match)
    - [Signature](#signature-1)
    - [Example](#example-1)
    - [Failed Match](#failed-match)
    - [Strict Match](#strict-match)
    - [Optional Parameters](#optional-parameters-2)
    - [Wildcards](#wildcards-1)
    - [Prefix Matching](#prefix-matching)
  - [Match Options](#match-options)
    - [delimiter](#delimiter-1)
    - [trailing](#trailing)
    - [strict](#strict)
    - [sensitive](#sensitive)
    - [end](#end)
    - [wildcardFormat](#wildcardformat)
    - [decode](#decode)
    - [constraints](#constraints-3)
  - [tokenize()](#tokenize)
    - [Signature](#signature-2)
    - [Example](#example-2)
  - [validateRoute()](#validateroute)
    - [Signature](#signature-3)
    - [Example](#example-3)
- [Built-in Constraints](#built-in-constraints)
  - [ConstraintValidation API](#constraintvalidation-api)
  - [decimal](#decimal)
  - [int](#int)
  - [uuid](#uuid)
  - [hex](#hex)
  - [min](#min)
  - [max](#max)
  - [range](#range)
  - [Number Formats](#number-formats)
  - [minlength](#minlength)
  - [maxlength](#maxlength)
  - [length](#length)
  - [list](#list)
  - [regex](#regex)
- [Custom Constraints](#custom-constraints)
  - [createConstraint](#createConstraint)
  - [registerConstraint()](#registerconstraint)
  - [unregisterConstraint()](#unregisterconstraint)
  - [hasConstraint()](#hasconstraint)
  - [getConstraint()](#getconstraint)
  - [resetConstraints()](#resetconstraints)
  - [Scoped Constraints](#scoped-constraints)
- [TypeScript](#typescript)
  - [Route Params](#route-params)
  - [Route Segments](#route-segments)
  - [Constraints](#constraints-4)
  - [Compile Options](#compile-options-1)
  - [Errors](#errors)
  - [Match Results](#match-results)
- [Module Imports](#module-imports)
  - [Root Import](#root-import)
  - [Constraint Namespace](#constraint-namespace)
  - [Deep Imports](#deep-imports)
- [Error Handling](#error-handling)
  - [Error Codes](#error-codes)
- [Migrating from v1](#migrating-from-v1)
  - [Unmatched Optional Params Are Left Out](#unmatched-optional-params-are-left-out)
  - [Errors Are Named PathKitError](#errors-are-named-pathkiterror)
  - [Text Before an Optional Param Stays Required](#text-before-an-optional-param-stays-required)
  - [Params Are Typed From the Route](#params-are-typed-from-the-route)
  - [Constraint Declarations Are Checked When a Route Is Created](#constraint-declarations-are-checked-when-a-route-is-created)
  - [Numeric Params Take Plain Digits Only](#numeric-params-take-plain-digits-only)
  - [`minlength` and `maxlength` Stay Within One Segment](#minlength-and-maxlength-stay-within-one-segment)
  - [New `hex` and `length` Constraints](#new-hex-and-length-constraints)
  - [Corrected Error Messages](#corrected-error-messages)
  - [Constraints Are Resolved When a Route Is Created](#constraints-are-resolved-when-a-route-is-created)
- [Migrating from `path-to-regexp`](#migrating-from-path-to-regexp)
  - [Converting Routes](#converting-routes)
  - [Converting Options](#converting-options)
  - [Checking a Match](#checking-a-match)
  - [Building Paths From Params](#building-paths-from-params)
  - [Error Types](#error-types)
  - [Different Splits in `path-to-regexp` 9](#different-splits-in-path-to-regexp-9)
  - [Not Available in pathkit](#not-available-in-pathkit)
- [Examples](#examples)
- [Design Goals](#design-goals)
- [License](#license)

---

# Installation

```bash
pnpm add @cookbook/pathkit
```

```bash
npm install @cookbook/pathkit
```

```bash
yarn add @cookbook/pathkit
```

```bash
bun add @cookbook/pathkit
```

---

# Inspiration

`@cookbook/pathkit` is heavily inspired by the Microsoft ASP.NET route template syntax and route constraint system.

Reference:

- ASP.NET Core Route Constraints Documentation
  [https://learn.microsoft.com/en-us/aspnet/core/fundamentals/routing?view=aspnetcore-9.0#route-constraints](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/routing?view=aspnetcore-9.0#route-constraints)

Examples:

```txt
/users/{id}
/users/{id:int}
/files/{*path}
/posts/{slug:regex([a-z0-9-]+)}
```

The goal is to provide a powerful and expressive route syntax for JavaScript and TypeScript applications while keeping the implementation lightweight and framework agnostic.

---

# Comparison with `path-to-regexp`

`path-to-regexp` 8 and 9 have no inline patterns, so a param matches any segment, and its type is the one you pass in:

```ts
import { compile, match } from 'path-to-regexp';

const matchUser = match<{ id: string }>('/users/:id');

matchUser('/users/42'); // { path: '/users/42', params: { id: '42' } }
matchUser('/users/abc'); // { path: '/users/abc', params: { id: 'abc' } }

compile('/users/:id')({ id: 'abc' }); // '/users/abc'
```

In pathkit, the constraint is part of the route. `match()` and `compile()` both check it, and the params type comes from the route:

```ts
import { compile, match } from '@cookbook/pathkit';

const matchUser = match('/users/{id:int}'); // params: { id: `${number}` }

matchUser('/users/42'); // { match: true, path: '/users/42', params: { id: '42' } }
matchUser('/users/abc'); // { match: false, params: null }

compile('/users/{id:int}')({ id: 'abc' }); // type error, and a PathKitError at runtime
```

To move existing routes over, see [Migrating from `path-to-regexp`](#migrating-from-path-to-regexp).

| Feature                            | @cookbook/pathkit | path-to-regexp                  |
| ---------------------------------- | ----------------- | ------------------------------- |
| Route compilation                  | Yes               | Yes                             |
| Route matching                     | Yes               | Yes                             |
| Route tokenization                 | Yes               | Partial                         |
| Route validation                   | Yes               | Syntax only, through `parse()`  |
| Runtime constraint system          | Yes               | No                              |
| Built-in constraints               | Yes               | No                              |
| Custom constraints                 | Yes               | Limited/custom parsing required |
| Optional parameters                | Yes               | Yes                             |
| Wildcard parameters                | Yes               | Yes                             |
| Configurable wildcard output       | Yes               | Partial                         |
| Prefix matching                    | Yes               | Yes                             |
| Case-sensitive matching option     | Yes               | Yes                             |
| Consumed match path                | Yes               | Yes                             |
| Parameter encoding on compile      | Opt-in            | Yes (default)                   |
| Parameter type enforcement         | Yes               | No                              |
| Strict match validation            | Yes               | No                              |
| TypeScript-first API               | Yes               | Partial                         |
| Param types inferred from routes   | Yes               | No                              |
| Framework agnostic                 | Yes               | Yes                             |
| Zero dependencies                  | Yes               | Yes                             |
| Runtime-safe constraint validation | Yes               | No                              |

`path-to-regexp` focuses primarily on transforming path patterns into regular expressions.

`@cookbook/pathkit` focuses on complete route tooling:

- Route parsing
- Validation
- Runtime-safe constraints
- Typed route segments
- Route compilation
- Route matching
- Extensibility through runtime constraint registration

---

# Features

- Zero dependencies
- Small runtime footprint
- Runtime-safe route validation
- Extensible constraint registry
- Scoped, per-route constraints
- Opt-in parameter encoding
- Machine-readable error codes
- Functional API
- Framework agnostic
- SSR compatible
- Exact and prefix route matching
- Configurable case sensitivity
- Configurable wildcard return format
- ESM + CommonJS exports
- Param types inferred from route literals
- Strong TypeScript support
- Optional strict matching for debugging constraint failures

---

# Performance

pathkit is benchmarked against `path-to-regexp` 9.0.1 on equivalent routes: neither decodes nor encodes values unless the row says so, and pathkit builds paths with `prune: false` where `path-to-regexp` gives the same output, since it does not prune. Each figure is the median of five runs; higher is faster. Each ratio is pathkit's median throughput divided by `path-to-regexp`'s.

| Scenario                            | pathkit, Node 22 (M ops/s) | path-to-regexp, Node 22 (M ops/s) | Ratio, Node 22 | Ratio, Node 20 |
| ----------------------------------- | -------------------------- | --------------------------------- | -------------- | -------------- |
| Match: static route                 | 18.57                      | 15.46                             | 1.20x          | 1.33x          |
| Match: single parameter             | 13.59                      | 11.13                             | 1.22x          | 1.16x          |
| Match: multiple parameters          | 9.72                       | 9.07                              | 1.07x          | 1.07x          |
| Match: optional parameter (omitted) | 17.30                      | 15.83                             | 1.09x          | 1.09x          |
| Match: wildcard                     | 13.39                      | 10.49                             | 1.28x          | 1.13x          |
| Match: long wildcard (50 segments)  | 7.89                       | 3.56                              | 2.22x          | 2.08x          |
| Match: custom delimiter             | 9.58                       | 8.38                              | 1.14x          | 1.00x          |
| Match: decoded parameter            | 5.74                       | 5.37                              | 1.07x          | 1.07x          |
| Match: failed match                 | 20.71                      | 19.59                             | 1.06x          | 1.12x          |
| Build: single parameter             | 18.86                      | 14.87                             | 1.27x          | 1.17x          |
| Build: multiple parameters          | 13.24                      | 11.02                             | 1.20x          | 1.14x          |
| Build: optional parameter (omitted) | 13.75                      | 8.64                              | 1.59x          | 1.42x          |
| Build: wildcard                     | 16.79                      | 14.84                             | 1.13x          | 1.13x          |
| Build: long wildcard (50 segments)  | 17.42                      | 15.55                             | 1.12x          | 1.14x          |
| Build: custom delimiter             | 13.61                      | 11.23                             | 1.21x          | 1.14x          |
| Build: encoded parameters           | 4.97                       | 4.68                              | 1.06x          | 1.05x          |
| Parse a route                       | 2.19                       | 1.68                              | 1.30x          | 1.32x          |
| Create a matcher                    | 0.92                       | 0.68                              | 1.34x          | 1.32x          |
| Create a path builder               | 1.83                       | 1.59                              | 1.15x          | 1.14x          |

On Node 20, matching with a custom delimiter runs at parity with `path-to-regexp`: single runs range from 0.68x to 1.56x. Every other row is faster on both versions.

Constraints, pruning and rejection have no `path-to-regexp` equivalent:

| pathkit only                                    | Node 22 (M ops/s) | Node 20 (M ops/s) |
| ----------------------------------------------- | ----------------- | ----------------- |
| Match `/users/{id}`                             | 14.70             | 16.20             |
| Match `/users/{id:int}`                         | 10.59             | 11.00             |
| Match `/users/{id:int:range(1,100)}`            | 7.78              | 7.69              |
| Reject `/users/abc` for `{id:int}`              | 20.24             | 22.79             |
| Reject `/users/500` for `{id:int:range(1,100)}` | 9.04              | 9.15              |
| Build `/users/{id}`                             | 13.13             | 13.49             |
| Build `/users/{id:int}`                         | 12.22             | 11.90             |
| Build `/users/{id:int:range(1,100)}`            | 10.29             | 8.80              |
| Build two params, `prune: all` (default)        | 12.54             | 12.47             |
| Build two params, `prune: false`                | 14.50             | 14.79             |

Minified and gzipped, all entries together take 8.6 KB as ES modules and 8.8 KB as CommonJS.

Measured with Node 22.22.2 and 20.19.5 on an Apple M1 Max with 32 GB of memory, macOS 14.5, Vitest 3.2.4. To reproduce:

```bash
pnpm bench
```

---

# Route Syntax

## Named Parameters

```txt
/users/{id}
```

`match()` needs each param name to be a JavaScript identifier, such as `id`, `userId` or `user_id`. It throws a `PathKitError` with code `invalid-pattern` for a name such as `{user-id}`.

## Optional Parameters

```txt
/users/{id?}
```

## Wildcard Parameters

```txt
/files/{*path}
```

## Optional Wildcards

```txt
/files/{*path?}
```

## Constraints

```txt
/users/{id:int}
/users/{id:uuid}
/orders/{id:hex:length(24)}
/products/{price:decimal:min(1):max(10)}
/products/{slug:minlength(3):maxlength(50)}
/posts/{slug:regex([a-z0-9-]+)}
/search/{type:list(view|expanded|details)}
```

Constraints can validate the parameter type, the numeric value, the value length, or a custom pattern. Numeric constraints take plain digits only, see [Number Formats](#number-formats).

## Multiple Constraints

```txt
/users/{id:int:range(1,100)}
/products/{price:decimal:min(1):max(10)}
/products/{slug:minlength(3):maxlength(50)}
```

---

# Type Inference

`compile()` and `match()` read a literal route and type their params from it, so no interface has to be written by hand. The route stays the single source of truth for both the types and the runtime validation.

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

---

# API

# compile()

Compiles a route pattern into a function.

## Signature

```ts
interface CompileOptions {
  delimiter?: string;
  prune?: 'all' | 'duplication' | 'trailing' | false;
}

type EncodeParam = (value: string) => string;

interface EncodeOptions {
  encode?: boolean | EncodeParam;
}

interface ConstraintOptions {
  constraints?: Readonly<Record<string, ConstraintValidation>>;
}

type TypeOrArray<T> = T | T[];

interface CompileParams {
  [key: string]: TypeOrArray<string | number | boolean> | null | undefined;
}

// Simplified: the params argument is optional when every param of the route is optional.
declare const compile: <Route extends string>(
  route: Route,
  options?: CompileOptions & EncodeOptions & ConstraintOptions,
) => (params: InferCompileParams<Route>) => string;
```

The params type is inferred from a literal route (see [Type Inference](#type-inference)). A route typed as `string` takes `CompileParams`.

## Example

```ts
import { compile } from '@cookbook/pathkit';

const toUser = compile('/users/{id}');

toUser({ id: 10 });

// /users/10
```

---

## Optional Parameters

```ts
const toSearch = compile('/search/{term?}');

toSearch();

// /search

toSearch({ term: 'hello' });

// /search/hello
```

---

## Wildcards

```ts
const toFile = compile('/files/{*path}');

toFile({
  path: ['users', 'john', 'avatar.png'],
});

// /files/users/john/avatar.png
```

---

## Constraints

```ts
const toPage = compile('/page/{type:list(home|dashboard)}');

toPage({ type: 'home' });

// /page/home
```

Invalid values are type errors, and throw at runtime:

```ts
toPage({ type: 'settings' });

// Type error: '"settings"' is not assignable to '"home" | "dashboard"'
// At runtime, throws:
// [Constraint] Parameter "type" must be one of: home, dashboard, instead got 'settings'
```

Invalid constraint declarations, such as `{id:range(a,b)}`, and constraints that are not registered throw when `compile()` creates the builder.

---

# Compile Options

## delimiter

Changes the route segment delimiter used for wildcard joins and route normalization.

```ts
compile('namespace.{*path}', {
  delimiter: '.',
})({
  path: ['frontend', 'typescript', 'routing'],
});

// namespace.frontend.typescript.routing
```

This is useful for non-slash route styles such as:

- dot-separated namespaces
- event routing
- CLI command patterns
- message topics
- internal identifiers

---

## prune

Controls route cleanup behavior after compilation.

Available values:

```ts
'all';
'duplication';
'trailing';
false;
```

### `'all'`

Removes duplicated delimiters and trailing delimiters.

```ts
compile('/hello//world/', {
  prune: 'all',
})();

// /hello/world
```

---

### `'duplication'`

Removes only duplicated delimiters.

```ts
compile('/hello//world/', {
  prune: 'duplication',
})();

// /hello/world/
```

---

### `'trailing'`

Removes only trailing delimiters.

```ts
compile('/hello//world/', {
  prune: 'trailing',
})();

// /hello//world
```

---

### `false`

Disables all cleanup behavior.

```ts
compile('/hello//world/', {
  prune: false,
})();

// /hello//world/
```

---

## encode

Controls whether parameter values are encoded before they are inserted into the route.

Default:

```ts
encode: false;
```

By default, values are inserted as-is:

```ts
compile('/users/{id}')({ id: 'john doe/admin' });

// /users/john doe/admin
```

Use `encode: true` to encode values with `encodeURIComponent`. This keeps reserved characters such as `/`, `?` and `#` inside a parameter from changing the route:

```ts
compile('/users/{id}', {
  encode: true,
})({ id: 'john doe/admin' });

// /users/john%20doe%2Fadmin
```

Wildcard values are encoded segment by segment, so delimiters between segments are kept. Array items are encoded individually, so a delimiter inside an item is encoded:

```ts
const toFile = compile('/files/{*path}', { encode: true });

toFile({ path: 'my docs/report.pdf' });

// /files/my%20docs/report.pdf

toFile({ path: ['a/b', 'c d'] });

// /files/a%2Fb/c%20d
```

Use a custom encoder function for framework-specific behavior:

```ts
compile('/tags/{tag}', {
  encode: (value) => value.toLowerCase().replaceAll(' ', '-'),
})({ tag: 'Hello World' });

// /tags/hello-world
```

Notes:

- Constraints validate the original, unencoded value.
- Numbers and booleans are converted to strings before encoding.
- `encode: true` pairs with the `match()` [`decode: true`](#decode) option, so `compile` and `match` round-trip.
- `encodeURIComponent` does not encode `.`, so pass a custom encoder when a custom `delimiter` such as `'.'` must not appear inside a value.

---

## constraints

Provides constraints for this compiled route only, without registering them globally.

```ts
import { compile, createConstraint } from '@cookbook/pathkit';

const even = createConstraint({
  parse: (paramName, value) => {
    if (Number(value) % 2) {
      throw new Error(`Parameter "${paramName}" must be even`);
    }
  },
  verify: () => {},
  toRegExp: () => '\\d+',
});

const toPage = compile('/page/{n:even}', {
  constraints: { even },
});

toPage({ n: 2 });

// /page/2
```

See [Scoped Constraints](#scoped-constraints).

---

# match()

Matches a route pattern against a path.

By default, `match()` is router-safe: constraint validation failures return a failed match instead of throwing. This makes it suitable for trying multiple route candidates.

Use `strict: true` when you want constraint validation errors to be thrown for debugging or development tooling.

Successful matches include the consumed `path`. For exact matches, this is the full matched path. For prefix matches with `end: false`, this is only the consumed prefix. This is useful for router-style integrations where a matched prefix must be stripped before continuing to nested middleware or child routes.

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

The params type is inferred from a literal route (see [Type Inference](#type-inference)). A route typed as `string` gives `MatchedParam`.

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

# Match Options

## delimiter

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

## trailing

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

## strict

Controls whether constraint validation errors are thrown.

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

## sensitive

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

---

## end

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

## wildcardFormat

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

## decode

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

To build paths that decode back to the same values, use the `compile()` [`encode: true`](#encode) option.

---

## constraints

Provides constraints for this matcher only, without registering them globally. They are used both for the generated regular expression and for value validation.

```ts
const matcher = match('/page/{n:even}', {
  constraints: { even },
});

matcher('/page/2');

// { match: true, path: '/page/2', params: { n: '2' } }
```

See [Scoped Constraints](#scoped-constraints).

---

# tokenize()

Tokenizes a route pattern into route segments.

## Signature

```ts
type TokenType = 'literal' | 'parameter';

interface Constraint {
  type: string;
  params: string;
}

interface LiteralSegment {
  type: 'literal';
  value: string;
}

interface ParameterSegment {
  type: 'parameter';
  name: string;
  wildcard: boolean;
  optional: boolean;
  constraints: Constraint[];
}

type RouteSegment = LiteralSegment | ParameterSegment;

declare const tokenize: (route: string) => RouteSegment[];
```

## Example

```ts
import { tokenize } from '@cookbook/pathkit';

tokenize('/users/{id:int}');
```

Returns:

```ts
[
  {
    type: 'literal',
    value: '/users/',
  },
  {
    type: 'parameter',
    name: 'id',
    wildcard: false,
    optional: false,
    constraints: [
      {
        type: 'int',
        params: '',
      },
    ],
  },
];
```

---

# validateRoute()

Validates route patterns before runtime usage.

## Signature

```ts
declare const validateRoute: (route: string, options?: ConstraintOptions) => void;
```

Pass `constraints` to validate routes that use [scoped constraints](#scoped-constraints).

## Example

```ts
import { validateRoute } from '@cookbook/pathkit';

validateRoute('/users/{id:int}');
```

Invalid routes throw descriptive errors.

```ts
validateRoute('/users/{id:unknown}');

// Error:
// [Constraint]: Unknown constraint type: "unknown" for route pattern "/users/{id:unknown}"
```

---

# Built-in Constraints

Constraints validate parameter values during `compile()` and `match()`.

Each constraint can also provide:

- `verify()` to validate the route constraint configuration itself
- `toRegExp()` to generate the matching pattern used by `match()`
- `prepare()`, optionally, to parse the constraint configuration once per route

---

## ConstraintValidation API

```ts
interface ConstraintValidation {
  (paramName: string, value: string | number | boolean | undefined, params: string): void;

  verify(paramName: string, params: string): void;

  toRegExp(params: string): string;

  prepare?(params: string): (value: string | number | boolean | undefined) => boolean;
}
```

`compile()` and `match()` look up each constraint and call its `verify()` once, when they create the route. When the constraint has `prepare()`, they also call it then, and check each value with the test it returns: a value that passes skips the constraint call, and a value that fails is passed to the constraint to throw its error, or rejected without building one by a non-strict `match()`. The test must return `true` exactly when calling the constraint with the same params would not throw. All built-in constraints implement `prepare()`.

---

## `decimal`

Validates that a parameter is a decimal.

### Syntax

```txt
{price:decimal}
```

### Example

```txt
/products/{price:decimal}
```

### Valid

```txt
/products/1
/products/1.5
/products/42
/products/9000
/products/200.99
```

### Invalid

```txt
/products/abc
/products/foo-1
/products/1e3
/products/.5
```

### Notes

- Does not accept constraint parameters
- Uses `-?\d+(?:\.\d+)?` as its match pattern
- Takes plain digits only, in `compile()` and in strict `match()` as in its pattern. Non-zero numbers closer to 0 than `1e-6`, and numbers from `1e21` on, print in exponent form, so they throw. See [Number Formats](#number-formats)

---

## `int`

Validates that a parameter is an integer.

### Syntax

```txt
{id:int}
```

### Example

```txt
/users/{id:int}
```

### Valid

```txt
/users/1
/users/42
/users/9000
```

### Invalid

```txt
/users/abc
/users/1.5
/users/1e3
/users/0x10
/users/foo-1
```

### Notes

- Does not accept constraint parameters
- Uses `-?\d+` as its match pattern
- Runtime validation is also applied during `compile()` and during `match()` when a path candidate matches the generated pattern
- Takes plain digits only, an optional minus followed by digits, in `compile()` and in strict `match()` as in its pattern: `42`, `-7` and `'01'` build, while `3.14`, `'1e3'`, `'0x10'`, `' 42'`, `'+5'`, `1e21` (which prints as `1e+21`) and `true` throw. See [Number Formats](#number-formats)

---

## `uuid`

Validates that a parameter value matches the canonical UUID format.

### Syntax

```txt
{id:uuid}
```

### Example

```txt
/users/{id:uuid}
```

### Valid

```txt
/users/550e8400-e29b-41d4-a716-446655440000
/users/00000000-0000-0000-0000-000000000000
/users/7d444840-9dc0-11d1-b245-5ffdce74fad2
```

### Invalid

```txt
/users/abc
/users/550e8400e29b41d4a716446655440000
/users/550e8400-e29b-41d4-a716
/users/zzzzzzzz-zzzz-zzzz-zzzz-zzzzzzzzzzzz
```

### Notes

- Does not accept constraint parameters
- Validates the standard hyphenated UUID format: `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`
- Matches UUID-like values such as UUID v1, v3, v4, and v5 when they use the canonical format
- Does not enforce a specific UUID version

---

## `hex`

Validates that a parameter value is made of hexadecimal digits, such as a hash, a MongoDB ObjectId or a color.

### Syntax

```txt
{hash:hex}
```

### Example

```txt
/commits/{sha:hex:minlength(7):maxlength(40)}
/tx/0x{hash:hex}
```

### Valid

```txt
/commits/9e86127
/commits/9E86127ABCDEF
/tx/0x1a2b
```

### Invalid

```txt
/commits/xyz
/commits/9e861
/tx/0xzz
```

### Notes

- Does not accept constraint parameters
- Uses `[0-9a-fA-F]+` as its match pattern, so both cases match, even with `sensitive: true`
- The value never includes a `0x` prefix: write the prefix in the route, as in `/tx/0x{hash:hex}`, which gives `hash: '1a2b'` for `/tx/0x1a2b`
- Takes strings only: `compile()` would print the number `255` as `'255'`, which reads as `0x255`, so numbers throw
- Takes its length from `length`, `minlength` and `maxlength`: `{id:hex:length(24)}`

---

## `min`

Validates that a numeric parameter value is greater than or equal to a minimum value.

### Syntax

```txt
{param:min(value)}
```

### Example

```txt
/products/{price:decimal:min(1)}
```

### Valid

```txt
/products/1
/products/9.99
/products/10
```

### Invalid

```txt
/products/0
/products/0.99
/products/abc
/products/1e3
```

### Notes

- The argument is required
- The argument must be numeric
- The comparison is inclusive
- Values are validated numerically
- Uses `-?\d+(?:\.\d+)?` as its match pattern, and takes plain digits only in `compile()` and in strict `match()`. See [Number Formats](#number-formats)
- Usually combined with `int` or `decimal` to enforce numeric route matching

---

## `max`

Validates that a numeric parameter value is less than or equal to a maximum value.

### Syntax

```txt
{param:max(value)}
```

### Example

```txt
/products/{price:decimal:max(10)}
```

### Valid

```txt
/products/1
/products/9.99
/products/10
```

### Invalid

```txt
/products/10.01
/products/11
/products/abc
/products/1e3
```

### Notes

- The argument is required
- The argument must be numeric
- The comparison is inclusive
- Values are validated numerically
- Uses `-?\d+(?:\.\d+)?` as its match pattern, and takes plain digits only in `compile()` and in strict `match()`. See [Number Formats](#number-formats)
- Usually combined with `int` or `decimal` to enforce numeric route matching

---

## `range`

Validates that a numeric parameter is inside an inclusive range.

### Syntax

```txt
{id:range(min,max)}
```

### Example

```txt
/users/{id:range(1,100)}
```

### Valid

```txt
/users/1
/users/50
/users/100
```

### Invalid

```txt
/users/0
/users/101
/users/-5
/users/abc
```

### Notes

- `min` and `max` are required
- The range is inclusive
- Values are validated numerically
- Uses `-?\d+(?:\.\d+)?` as its match pattern, so negative bounds work: `{t:range(-20,40)}` matches `/t/-5`
- Takes plain digits only in `compile()` and in strict `match()`. See [Number Formats](#number-formats)

---

## Number Formats

`int`, `decimal`, `min`, `max` and `range` take numbers written as plain digits: an optional minus, digits, and for all but `int` an optional dot followed by digits. Their match patterns read only that text, and `compile()` and strict `match()` apply the same rule, so every path `compile()` builds is one `match()` accepts.

JavaScript reads more forms as numbers, such as `'0x10'`, `'1e3'`, `'+5'`, `' 42'`, `'.5'` and `Infinity`. These throw `constraint-violation`:

```txt
[Constraint] Parameter "id" must be an integer written as plain digits (like 42 or -7), instead got '1e3'
```

Plain digits are the only form that `Number()`, `parseInt()`, `parseFloat()` and `BigInt()` all read the same way. `parseInt('1e3')` is `1`, `parseFloat('0x10')` is `0`, and `BigInt('1e3')` throws, so accepting other forms would let a route check one number while the app reads another. It also keeps one URL per value.

For values written in other forms, use a constraint that names the format:

- Hex IDs: [`hex`](#hex), with the `0x` prefix written in the route, such as `/tx/0x{hash:hex}`
- Any other format: a [custom constraint](#custom-constraints) or `regex(...)`, whose pattern `compile()` and `match()` both follow

---

## `minlength`

Validates that a parameter value has at least the specified number of characters.

### Syntax

```txt
{param:minlength(length)}
```

### Example

```txt
/products/{slug:minlength(3)}
```

### Valid

```txt
/products/foo
/products/product-123
/products/águia
/products/你好世界
```

### Invalid

```txt
/products/a
/products/ab
```

### Notes

- The argument is required
- The argument must be a positive integer
- Validates the parameter value length, not its numeric value
- Brings no match pattern of its own: the param matches one segment, or the pattern of another constraint, as in `{sha:hex:minlength(7)}`
- Can be combined with `maxlength` to enforce a bounded length

---

## `maxlength`

Validates that a parameter value has no more than the specified number of characters.

### Syntax

```txt
{param:maxlength(length)}
```

### Example

```txt
/products/{slug:maxlength(12)}
```

### Valid

```txt
/products/foo
/products/product-123
/products/águia
/products/你好世界
```

### Invalid

```txt
/products/this-slug-is-too-long
```

### Notes

- The argument is required
- The argument must be a positive integer
- Validates the parameter value length, not its numeric value
- Brings no match pattern of its own: the param matches one segment, or the pattern of another constraint, as in `{sha:hex:maxlength(40)}`
- Can be combined with `minlength` to enforce a bounded length

---

## `length`

Validates that a parameter value has exactly the specified number of characters.

### Syntax

```txt
{param:length(length)}
```

### Example

```txt
/orders/{id:hex:length(24)}
```

### Valid

```txt
/orders/507f1f77bcf86cd799439011
/orders/65A1B2C3D4E5F60718293A4B
```

### Invalid

```txt
/orders/507f1f77bcf86cd79943901
/orders/507f1f77bcf86cd7994390112
/orders/507f1f77bcf86cd79943901z
```

### Notes

- The argument is required
- The argument must be a positive integer
- Validates the parameter value length, not its numeric value
- Brings no match pattern of its own: the param matches one segment, or the pattern of another constraint such as `hex`
- For a length range, use `minlength` and `maxlength`

---

## `list`

Validates that a parameter matches one item from a pipe-separated list.

### Syntax

```txt
{param:list(item1|item2|item3)}
```

### Example

```txt
/search/{type:list(view|expanded|details)}
```

### Valid

```txt
/search/view
/search/expanded
/search/details
```

### Invalid

```txt
/search/grid
/search/detail
```

### Notes

- Items are separated with `|`
- Matching is exact
- List values are also used to generate the matcher RegExp

---

## `regex`

Validates that a parameter matches a custom regular expression.

### Syntax

```txt
{param:regex(pattern)}
```

### Example

```txt
/posts/{slug:regex([a-z0-9-]+)}
```

### Valid

```txt
/posts/hello-world
/posts/post-123
```

### Invalid

```txt
/posts/HelloWorld
/posts/hello_world
```

### Notes

- The regex is used by both `compile()` validation and `match()` route matching
- Do not include route delimiters unless the parameter is intended to match them
- For cross-segment matching, use a wildcard parameter instead
- The `regex` constraint pattern should be provided as a raw regex source, without the conventional JavaScript regex delimiters `/.../`.

  Example:

  ```txt
  /posts/{slug:regex(/[a-z0-9-]+/)} // WRONG: the slashes become part of the pattern
  /posts/{slug:regex([a-z0-9-]+)} // CORRECT
  ```

---

# Custom Constraints

Custom constraints are registered globally at runtime.

A custom constraint must be created using `createConstraint`.

Register a custom constraint before creating the routes that use it: `compile()` and `match()` look up constraints once, when they create the route.

## `createConstraint`

Creates a custom parameter constraint implementation.

### Signature

```ts
declare const createConstraint = ({
  parse,
  verify,
  toRegExp,
}: {
  parse: (...args: Parameters<ConstraintValidation>) => void;
  verify: ConstraintValidation['verify'];
  toRegExp: ConstraintValidation['toRegExp'];
}) => ConstraintValidation;
```

### Methods

#### `parse`

Implements the runtime validation logic for the parameter value.

This method is executed when the route parameter is matched and receives:

- `paramName`: parameter name
- `value`: extracted parameter value
- `params`: constraint configuration value

Throw an error if the parameter value is invalid.

#### `verify`

Validates the constraint configuration itself.

Use this method to ensure the constraint declaration is valid and correctly formatted before `parse` is executed.

Typical use cases include:

- validating constraint arguments
- rejecting unsupported parameters
- validating parameter formatting

#### `toRegExp`

Returns the regular expression pattern used to extract and match the parameter value from the route.

The returned value must be a valid regex pattern string without delimiters.

### Example

```ts
import { createConstraint } from '@cookbook/pathkit';

const slug = createConstraint({
  parse: (paramName, value) => {
    if (typeof value !== 'string') {
      throw new Error(`Parameter "${paramName}" must be a string`);
    }

    if (!/^[a-z0-9-]+$/.test(value)) {
      throw new Error(`Parameter "${paramName}" must be a valid slug`);
    }
  },

  verify: (paramName, params) => {
    if (params.trim().length) {
      throw new Error(
        `[Constraint] Constraint 'slug' declared for '${paramName}' does not accept parameters, ` +
          `but received '${params}'.`,
      );
    }
  },

  toRegExp: () => '[a-z0-9-]+',
});
```

Note: `verify` is called automatically before `parse` is executed, and when `compile()` or `match()` creates a route that uses the constraint.

---

## registerConstraint()

Registers or replaces a constraint.

### Signature

```ts
declare const registerConstraint: (name: string, constraint: ConstraintValidation) => void;
```

If a constraint with the same name already exists, it is replaced. Routes created before keep the constraint they were created with.

### Example

```ts
import { match, registerConstraint } from '@cookbook/pathkit';

registerConstraint('slug', slug);

const matcher = match('/posts/{slug:slug}');

matcher('/posts/hello-world');
```

Returns:

```ts
{
  match: true,
  path: '/posts/hello-world',
  params: {
    slug: 'hello-world',
  },
}
```

Invalid values return a failed match by default:

```ts
matcher('/posts/heiß');
```

Returns:

```ts
{
  match: false,
  params: null,
}
```

Use strict mode to throw the custom constraint error:

```ts
const strictMatcher = match('/posts/{slug:slug}', {
  strict: true,
});

strictMatcher('/posts/heiß');
```

Throws:

```txt
Parameter "slug" must be a valid slug
```

---

## unregisterConstraint()

Removes a runtime constraint.

### Signature

```ts
declare const unregisterConstraint: (name: string) => void;
```

### Example

```ts
import { unregisterConstraint } from '@cookbook/pathkit';

unregisterConstraint('slug');
```

---

## hasConstraint()

Checks whether a constraint exists.

### Signature

```ts
declare const hasConstraint: (name: string) => boolean;
```

### Example

```ts
import { hasConstraint } from '@cookbook/pathkit';

hasConstraint('slug');
```

---

## getConstraint()

Returns a registered constraint.

### Signature

```ts
declare const getConstraint: (name: string) => ConstraintValidation | undefined;
```

### Example

```ts
import { getConstraint } from '@cookbook/pathkit';

const constraint = getConstraint('slug');
```

---

## resetConstraints()

Restores the built-in constraint registry and removes runtime customizations.

Useful for tests.

### Signature

```ts
declare const resetConstraints: () => void;
```

---

## Scoped Constraints

`compile()`, `match()` and `validateRoute()` accept a `constraints` option. Scoped constraints apply only to that call and never touch the global registry, so two modules can use the same constraint name with different rules.

```ts
import { compile, match, validateRoute } from '@cookbook/pathkit';

const constraints = { slug };

validateRoute('/posts/{slug:slug}', { constraints });

const matchPost = match('/posts/{slug:slug}', { constraints });
const toPost = compile('/posts/{slug:slug}', { constraints });
```

Resolution order:

1. Scoped constraints passed in `constraints`.
2. Constraints in the global registry, including built-ins.

A scoped constraint with the same name as a registered one takes precedence for that call only.

---

# TypeScript

## Route Params

```ts
import type {
  CompileParams,
  InferCompileParams,
  InferMatchParams,
  RouteParam,
  RouteParams,
} from '@cookbook/pathkit';
```

See [Type Inference](#type-inference).

---

## Route Segments

```ts
import type { RouteSegment, LiteralSegment, ParameterSegment } from '@cookbook/pathkit';
```

---

## Constraints

```ts
import type {
  Constraint,
  ConstraintMap,
  ConstraintOptions,
  ConstraintValidation,
} from '@cookbook/pathkit';
```

---

## Compile Options

```ts
import type { CompileOptions, EncodeOptions, EncodeParam } from '@cookbook/pathkit';
```

---

## Errors

```ts
import { PathKitError, type PathKitErrorCode } from '@cookbook/pathkit';
```

---

## Match Results

```ts
import type { MatchedParam, MatchResult, MatchOptions, WildcardFormat } from '@cookbook/pathkit';
```

`MatchResult` takes the params type as an optional argument, `MatchedParam` by default. Matched values are `string`, or `string[]` for wildcard params when `wildcardFormat: 'array'` is enabled. Optional params that did not match are left out.

Successful `MatchResult` values include the consumed `path`. Failed match results include `params: null` and do not include `path`.

---

# Module Imports

## Root Import

```ts
import { compile, match, tokenize, validateRoute } from '@cookbook/pathkit';
```

---

## Constraint Namespace

```ts
import { constraints } from '@cookbook/pathkit';

constraints.registerConstraint(...);
```

---

## Deep Imports

```ts
import match from '@cookbook/pathkit/match';
import compile from '@cookbook/pathkit/compile';
```

---

# Error Handling

All validation and parsing errors thrown by pathkit are `PathKitError` instances. `PathKitError` extends `Error`, keeps the same descriptive messages and adds a machine-readable `code` and, when known, the `param` name. Its `name` is `'PathKitError'`, so logs and stack traces read `PathKitError: ...`.

```ts
import { compile, PathKitError } from '@cookbook/pathkit';

try {
  compile('/users/{id}')({});
} catch (error) {
  if (error instanceof PathKitError && error.code === 'missing-param') {
    console.log(error.param);
    // id
  }
}
```

## Error Codes

| Code                   | Thrown by                                                       | Meaning                                                                                                   |
| ---------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `invalid-pattern`      | `tokenize()`, `compile()`, `match()`, `validateRoute()`         | The route pattern cannot be parsed, or, in `match()`, a param name is not a JavaScript identifier.        |
| `duplicate-param`      | `match()`                                                       | A parameter name is declared more than once. Usually reported earlier as `invalid-pattern` by the parser. |
| `unknown-constraint`   | `compile()`, `match()`, `validateRoute()`                       | A constraint is neither scoped nor registered.                                                            |
| `invalid-constraint`   | built-in constraints, `compile()`, `match()`, `validateRoute()` | A constraint is declared with invalid parameters.                                                         |
| `constraint-violation` | built-in constraints                                            | A parameter value does not satisfy a built-in constraint.                                                 |
| `missing-param`        | `compile()`                                                     | A required parameter is missing or empty.                                                                 |
| `invalid-param`        | `compile()`                                                     | A parameter value is not a string, number or boolean.                                                     |

Errors thrown by custom constraints and decoders are passed through unchanged.

`instanceof PathKitError` fails for an error from another copy of pathkit, as when an app loads both the ES module and the CommonJS build. Check `error.name === 'PathKitError'` and `error.code` instead to recognize errors from any copy.

## compile()

`compile()` throws when it creates the builder from an invalid route pattern, an invalid constraint declaration or a constraint that is not registered. The builder throws when required params are missing or provided params do not satisfy constraints.

A required param is missing when its value is `null`, `undefined`, `''` or an array that joins to `''` (such as `[]`). An optional param with such a value is left out of the path, and its constraints are not checked.

```txt
[Compile] Missing required parameter: id
```

```txt
[Constraint] Parameter "page" must be one of: home, dashboard, instead got 'settings'
```

## match()

`match()` throws when it creates the matcher from an invalid route pattern, an invalid constraint declaration or a constraint that is not registered.

The matcher returns failed matches by default when a path does not match the route or does not satisfy route constraints.

```ts
{
  match: false,
  params: null,
}
```

Successful matches include the consumed path.

```ts
{
  match: true,
  path: '/users/42',
  params: {
    id: '42',
  },
}
```

With `strict: true`, constraint validation errors are thrown instead of being converted into failed matches.

```txt
[Constraint] Parameter "id" must be a number, instead got 'string'
```

Decode errors are always thrown when `decode` is enabled. They are not converted into failed matches, because malformed encoded path values are input errors rather than route misses.

## tokenize() / validateRoute()

Invalid route patterns and invalid constraint declarations throw.

```txt
[Tokenize] Invalid route pattern: [Parser] Expected closing brace "}" on '/users/{id'
```

```txt
[Constraint]: Unknown constraint type: "unknown" for route pattern "/users/{id:unknown}"
```

---

# Migrating from v1

v2 changes behavior in the places below. Everything else is unchanged, including error codes, option defaults and the error messages not listed here.

## Unmatched Optional Params Are Left Out

`match()` no longer returns optional params that did not match:

```ts
match('/search/{term?}')('/search').params;

// v1: { term: undefined }
// v2: {}
```

Reading `params.term` still gives `undefined`. Only code that checks `'term' in params`, or lists `Object.keys(params)`, sees a difference.

## Errors Are Named PathKitError

`PathKitError` now has the name `'PathKitError'` instead of the inherited `'Error'`, so `error.name`, `String(error)` and the first line of its stack read `PathKitError: ...` instead of `Error: ...`. Messages, codes and `instanceof` checks are unchanged. Update code that compares `error.name` with `'Error'`, or log snapshots that include the name.

## Text Before an Optional Param Stays Required

In v1, `match()` left out the last character before an optional param together with the param, whatever that character was. Now only the delimiter is left out with it, and any other text is matched as written, as `compile()` writes it:

```ts
match('/users{id?}')('/users'); // v1: no match, v2: matches
match('/users{id?}')('/user'); // v1: matches, v2: no match
match('/file.{ext?}')('/file.'); // v1: no match, v2: matches
match('/file.{ext?}')('/file'); // v1: matches, v2: no match
```

`compile('/file.{ext?}')()` builds `/file.` in both versions. To match `/file` as well, add a route without the extension.

## Params Are Typed From the Route

`compile()` and `match()` infer their params from a literal route (see [Type Inference](#type-inference)). Code that type-checked in v1 can now fail to type-check when:

- a param name is misspelled, or a required param is missing;
- a value has the wrong type, such as `'abc'` or `true` for `{id:int}`, which accepts `` number | `${number}` ``;
- an array is passed to a param that is not a wildcard (the runtime still joins it);
- a `MatchResult` reads a param the route does not declare;
- a literal route cannot be parsed;
- a generic `Route extends string` is passed to `compile()` or `match()`. Pass it as `string`: `compile(route as string)`.

Routes typed as `string` keep the v1 types.

## Constraint Declarations Are Checked When a Route Is Created

`compile()` and `match()` now throw when they create the route, not when it is first used:

- Invalid constraint params, such as `{id:range(a,b)}`, throw `invalid-constraint`, with the v1 message, even on an optional param that is never given.
- A constraint that is neither registered nor passed in the `constraints` option throws `unknown-constraint`. `match()` uses the message strict mode already used, in both modes; in v1, a non-strict matcher created this way never matched a path with a value for the param.

## Numeric Params Take Plain Digits Only

`int`, `min`, `max` and `range` now check, in `compile()` and in strict `match()`, that a value is written as plain digits, as their match patterns already did in a non-strict `match()` (see [Number Formats](#number-formats)). Values that v1 accepted there now throw `constraint-violation`:

- `int`: non-integers such as `3.14` and `'1.5'`, other forms such as `'1e3'`, `'0x10'`, `' 42'` and `'+5'`, numbers from `1e21` on, and `true`
- `min`, `max` and `range`: other forms such as `'0x10'`, `'1e3'`, `'5.'`, `' 3'` and `Infinity`, non-zero numbers closer to 0 than `1e-6`, numbers from `1e21` on, and booleans

```txt
[Constraint] Parameter "id" must be an integer written as plain digits (like 42 or -7), instead got '3.14'
[Constraint] Parameter "n" must be a number written as plain digits (like 42 or -1.5), instead got '0x10'
```

`decimal` already rejected these values. For numbers in other forms it now throws the plain-digits message instead of `must be a decimal number`.

`int`, `min`, `max` and `range` also reject an empty value, as `decimal` did. A required param can only get one from a pattern that matches empty text, so `match('/x/{n:regex(\\d*):int}')('/x/')` no longer matches with `n: ''`, and a strict `match('/x/{*n:int}')` throws for `/x/`. Optional params with an empty value are not checked by their constraints.

`range` also matches negative values in a non-strict `match()`: `{t:range(-20,40)}` now matches `/t/-5`, as strict mode and `compile()` already did.

## `minlength` and `maxlength` Stay Within One Segment

In v1, `minlength` and `maxlength` gave `match()` the pattern `.*`, so a non-strict `match()` let the param span slashes unless a constraint before them had a pattern: `match('/u/{name:minlength(3)}')('/u/abc/def')` matched with `name: 'abc/def'`. Such params now match one segment, as they already did in strict mode and as params without constraints do. The `.*` pattern also let a `maxlength` param match an empty value: `match('/u/{name:maxlength(5)}')('/u/')` matched with `name: ''` and no longer matches.

## New `hex` and `length` Constraints

`hex` and `length` are now built in. A constraint you register under one of these names still replaces the built-in one, but its params get the built-in types (`string` for `hex`). Pass it in the `constraints` option instead to keep the base type.

## Corrected Error Messages

Three error messages lose typos: the `regex` message no longer ends with a stray `'`, `minlength` and `maxlength` say `must have a min length of` and `must have a max length of` instead of `must have min legth of` and `must have max legth of`, and their param check says `greater than or equal to 1` instead of `greather or equal to 1`.

## Constraints Are Resolved When a Route Is Created

A route keeps the constraints it was created with. Register custom constraints before creating the routes that use them: registering, replacing or unregistering a constraint afterwards no longer changes routes that already exist.

```ts
registerConstraint('slug', slug);

const matchPost = match('/posts/{slug:slug}'); // uses `slug`

registerConstraint('slug', otherSlug); // matchPost still uses `slug`
```

---

# Migrating from `path-to-regexp`

pathkit is not a drop-in replacement for `path-to-regexp`: routes use a different syntax, and some defaults and results differ. This section covers `path-to-regexp` 8 and 9, which use the same route syntax, and 6, the last version with `:id?` and inline patterns. The tables show routes as route text: in a JavaScript string, write each backslash twice, as in `'/users/{id:regex(\\d+)}'`.

## Converting Routes

| `path-to-regexp` 8 and 9 | `path-to-regexp` 6        | pathkit                                                      |
| ------------------------ | ------------------------- | ------------------------------------------------------------ |
| `/users/:id`             | `/users/:id`              | `/users/{id}`                                                |
| `/users{/:id}`           | `/users/:id?`             | `/users/{id?}`                                               |
| `/users{/:id}/delete`    | `/users/:id?/delete`      | `/users/{id?}/delete`                                        |
| `/files/*path`           | `/files/:path+`           | `/files/{*path}`                                             |
| `/files{/*path}`         | `/files/:path*`           | `/files/{*path?}`                                            |
| Not supported            | `/users/:id(\d+)`         | `/users/{id:regex(\d+)}`                                     |
| Not supported            | `/:type(home\|dashboard)` | `/{type:list(home\|dashboard)}`                              |
| `/:"my-name"`            | Not supported             | Not supported: use a JavaScript identifier, as in `{myName}` |
| `/file{.:ext}`           | `/file{.:ext}?`           | No single route: use `/file` and `/file.{ext}`               |
| `match(['/a', '/b'])`    | `match(['/a', '/b'])`     | One matcher per route                                        |

- A route that was not converted does not throw. pathkit reads `:id` and `*path` as text, so `match('/users/:id')` matches only the path `/users/:id`.
- `{id:int}` is close to `regex(\d+)`, but it also accepts a minus sign, as in `-7`, and types the param as `` `${number}` ``.
- `/files/{*path}` also matches `/files/`, with `path: ''`. `/files/*path` does not.
- `/file.{ext?}` is not `/file{.:ext}`: it matches `/file.` and `/file.json`, but not `/file`, because only a delimiter is left out with an optional param (see [Optional Parameters](#optional-parameters-2)).

## Converting Options

| `path-to-regexp`                                                               | pathkit                                                                 |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `decode`: `decodeURIComponent` by default in 8 and 9, none in 6                | `decode: false` by default. Pass `decode: true` to decode as 8 and 9 do |
| `encode` in `compile()`: `encodeURIComponent` by default in 8 and 9, none in 6 | `encode: false` by default. Pass `encode: true` to encode as 8 and 9 do |
| `trailing` in 8 and 9, `strict` in 6                                           | `trailing`, `true` by default. 6's `strict: true` is `trailing: false`  |
| `sensitive`, `end` and `delimiter`                                             | Same names, with the defaults of 8 and 9                                |
| Wildcard values are arrays                                                     | Strings by default. Pass `wildcardFormat: 'array'` for arrays           |
| 6's `start`, `endsWith`, `prefixes` and `validate`                             | No equivalent                                                           |

pathkit's `strict` option is not 6's: it makes `match()` throw constraint errors instead of returning a failed match (see [strict](#strict)).

With `decode: true` and `wildcardFormat: 'array'`, wildcard values are split, then decoded segment by segment, as in 8 and 9: `/files/a%2Fb/c` gives `path: ['a/b', 'c']`.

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

A successful match has `match: true`, `path` and `params`. It has no `index`, which 6 returned.

## Building Paths From Params

- `compile()` takes numbers and booleans as well as strings. 8 and 9 throw a `TypeError` for them.
- A wildcard takes a string or an array. 8 and 9 take an array only.
- Values are inserted as they are unless you pass `encode: true`. 6 checks each value against the param's pattern by default, so `compile('/users/:id')({ id: 'a/b' })` throws in 6, while pathkit's `compile('/users/{id}')({ id: 'a/b' })` builds `/users/a/b`.
- `compile()` removes repeated and trailing delimiters by default (`prune: 'all'`), so `compile('/users/{id}/')({ id: 1 })` builds `/users/1`, where `path-to-regexp` builds `/users/1/`. Pass `prune: 'duplication'` to keep a trailing delimiter. With `prune: false`, a left-out optional param between two delimiters leaves both: `/users/{id?}/delete` builds `/users//delete` (see [prune](#prune)).

## Error Types

`path-to-regexp` throws a `TypeError`. From 8.3 on, an invalid route throws a `PathError`, which extends `TypeError`. pathkit throws a `PathKitError` with a `code`, such as `invalid-pattern` or `missing-param` (see [Error Handling](#error-handling)).

## Different Splits in `path-to-regexp` 9

When one segment holds several params, the last of them takes as much text as it can in `path-to-regexp` 9, while the first does in pathkit, 8 and 6:

```ts
// path-to-regexp 9
match('/:name.:ext')('/file.tar.gz'); // params: { name: 'file', ext: 'tar.gz' }

// path-to-regexp 6 and 8 give the same params as pathkit
match('/{name}.{ext}')('/file.tar.gz'); // params: { name: 'file.tar', ext: 'gz' }
```

No option changes this. Test such routes with paths that hold the text between the params more than once.

## Not Available in pathkit

- `pathToRegexp()`: pathkit does not expose the regular expression it builds.
- `parse()` and `stringify()`: `tokenize()` returns route segments in its own shape, and there is no `stringify()`.
- 6's `tokensToFunction()`, `tokensToRegexp()` and `regexpToFunction()`.
- An array of routes in one matcher.
- A literal `{` in a route.

---

# Examples

See the [`examples`](./examples) directory for complete real-world usage examples.

---

# Design Goals

- Predictable behavior
- Minimal abstractions
- Runtime safety
- Composable APIs
- Framework independence
- Extensibility through constraints
- Small API surface

---

# License

MIT
