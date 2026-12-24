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

[![Try it in the playground](/assets/playground-button.svg)](https://the-cookbook.github.io/pathkit/)

**Why pathkit**

- **Constraints live in the route.** `{id:int}`, `{id:uuid}`, `{page:range(1,100)}`, `{slug:regex([a-z0-9-]+)}` and your own. `path-to-regexp` dropped inline patterns such as `/:id(\d+)` in v8; pathkit keeps them, with types.
- **Types come from the route string.** Unknown, missing and wrongly typed params are type errors when you build a path, and matched params come back typed.
- **Fast and small.** Faster than `path-to-regexp` v9 on every Node 22 row of the [benchmarks](#performance), 8.6 KB minified and gzipped, ESM and CommonJS.

The syntax follows ASP.NET Core route templates (see [Inspiration](#inspiration)).

---

# Table of Contents

- [Installation](#installation)
- [Module Imports](#module-imports)
  - [Root Import](#root-import)
  - [Constraint Namespace](#constraint-namespace)
  - [Deep Imports](#deep-imports)
- [Documentation](#documentation)
  - [`compile()`](https://github.com/the-cookbook/pathkit/blob/main/docs/compile.md)
  - [`match()`](https://github.com/the-cookbook/pathkit/blob/main/docs/match.md)
  - [`tokenize()`](https://github.com/the-cookbook/pathkit/blob/main/docs/tokenize.md)
  - [`validateRoute()`](https://github.com/the-cookbook/pathkit/blob/main/docs/validate-route.md)
  - [Built-in Constraints](https://github.com/the-cookbook/pathkit/blob/main/docs/constraints.md)
  - [Custom Constraints](https://github.com/the-cookbook/pathkit/blob/main/docs/custom-constraints.md)
  - [Type Inference](https://github.com/the-cookbook/pathkit/blob/main/docs/type-inference.md)
  - [TypeScript](https://github.com/the-cookbook/pathkit/blob/main/docs/typescript.md)
  - [Error Handling](https://github.com/the-cookbook/pathkit/blob/main/docs/errors.md)
  - [Migrating from v1](https://github.com/the-cookbook/pathkit/blob/main/docs/migrating-from-v1.md)
  - [Migrating from `path-to-regexp`](https://github.com/the-cookbook/pathkit/blob/main/docs/migrating-from-path-to-regexp.md)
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

# Documentation

The full reference, one page per function or topic:

| Page                                                                                                                       | What it covers                                                           |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [`compile()`](https://github.com/the-cookbook/pathkit/blob/main/docs/compile.md)                                           | Build a path from params, and the compile options.                       |
| [`match()`](https://github.com/the-cookbook/pathkit/blob/main/docs/match.md)                                               | Read params from a path, and the match options.                          |
| [`tokenize()`](https://github.com/the-cookbook/pathkit/blob/main/docs/tokenize.md)                                         | Parse a route into its segments.                                         |
| [`validateRoute()`](https://github.com/the-cookbook/pathkit/blob/main/docs/validate-route.md)                              | Check a route and its constraints without building a matcher.            |
| [Built-in Constraints](https://github.com/the-cookbook/pathkit/blob/main/docs/constraints.md)                              | Every built-in constraint, with its parameters.                          |
| [Custom Constraints](https://github.com/the-cookbook/pathkit/blob/main/docs/custom-constraints.md)                         | Write, register and scope your own constraints.                          |
| [Type Inference](https://github.com/the-cookbook/pathkit/blob/main/docs/type-inference.md)                                 | How pathkit types params from the route string.                          |
| [TypeScript](https://github.com/the-cookbook/pathkit/blob/main/docs/typescript.md)                                         | The types pathkit exports.                                               |
| [Error Handling](https://github.com/the-cookbook/pathkit/blob/main/docs/errors.md)                                         | `PathKitError`, its codes, and what each function throws.                |
| [Migrating from v1](https://github.com/the-cookbook/pathkit/blob/main/docs/migrating-from-v1.md)                           | What changed in pathkit 2.                                               |
| [Migrating from `path-to-regexp`](https://github.com/the-cookbook/pathkit/blob/main/docs/migrating-from-path-to-regexp.md) | Move routes, options and calls over from `path-to-regexp` v6, v8 and v9. |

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

`path-to-regexp` v8 and v9 have no inline patterns, so a param matches any segment, and its type is the one you pass in:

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

To move existing routes over, see [Migrating from `path-to-regexp`](https://github.com/the-cookbook/pathkit/blob/main/docs/migrating-from-path-to-regexp.md), or let a coding agent do it with the [`migrate-to-pathkit`](https://github.com/the-cookbook/pathkit/blob/main/skills/migrate-to-pathkit/SKILL.md) skill.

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

Constraints can validate the parameter type, the numeric value, the value length, or a custom pattern. Numeric constraints take plain digits only, see [Number Formats](https://github.com/the-cookbook/pathkit/blob/main/docs/constraints.md#number-formats).

## Multiple Constraints

```txt
/users/{id:int:range(1,100)}
/products/{price:decimal:min(1):max(10)}
/products/{slug:minlength(3):maxlength(50)}
```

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
