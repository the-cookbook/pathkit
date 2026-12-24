# TypeScript

- [Route Params](#route-params)
- [Route Segments](#route-segments)
- [Constraints](#constraints)
- [Compile Options](#compile-options)
- [Errors](#errors)
- [Match Results](#match-results)

---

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

See [Type Inference](type-inference.md).

---

## Route Segments

```ts
import type { RouteSegment, LiteralSegment, ParameterSegment } from '@cookbook/pathkit';
```

`Token` and `TokenType` are exported too. They describe the lexer's tokens, not route segments.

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
import type {
  DecodeParam,
  MatchedParam,
  MatchOptions,
  MatchResult,
  WildcardFormat,
} from '@cookbook/pathkit';
```

`MatchResult` takes the params type as an optional argument, `MatchedParam` by default. Matched values are `string`, or `string[]` for wildcard params when `wildcardFormat: 'array'` is enabled. Optional params that did not match are left out.

Successful `MatchResult` values include the consumed `path`. Failed match results include `params: null` and do not include `path`.
