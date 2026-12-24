# compile()

Compiles a route pattern into a function.

- [Signature](#signature)
- [Example](#example)
- [Optional Parameters](#optional-parameters)
- [Wildcards](#wildcards)
- [Constraints](#constraints)
- [Compile Options](#compile-options)
  - [delimiter](#delimiter)
  - [prune](#prune)
  - [encode](#encode)
  - [constraints](#constraints-1)

---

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

The params type is inferred from a literal route (see [Type Inference](type-inference.md)). A route typed as `string` takes `CompileParams`.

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

## Compile Options

### delimiter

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

### prune

Controls route cleanup behavior after compilation.

Available values:

```ts
'all';
'duplication';
'trailing';
false;
```

#### `'all'`

Removes duplicated delimiters and trailing delimiters.

```ts
compile('/hello//world/', {
  prune: 'all',
})();

// /hello/world
```

A path left with two or more delimiters and nothing else becomes an empty string: `compile('/{lang?}/')()` returns `''`. A path left with one delimiter, as from `/` or `/{lang?}`, stays `/`.

---

#### `'duplication'`

Removes only duplicated delimiters.

```ts
compile('/hello//world/', {
  prune: 'duplication',
})();

// /hello/world/
```

---

#### `'trailing'`

Removes only trailing delimiters.

```ts
compile('/hello//world/', {
  prune: 'trailing',
})();

// /hello//world
```

---

#### `false`

Disables all cleanup behavior.

```ts
compile('/hello//world/', {
  prune: false,
})();

// /hello//world/
```

---

### encode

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
- `encode: true` pairs with the `match()` [`decode: true`](match.md#decode) option, so `compile` and `match` round-trip.
- `encodeURIComponent` does not encode `.`, so pass a custom encoder when a custom `delimiter` such as `'.'` must not appear inside a value.

---

### constraints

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

See [Scoped Constraints](custom-constraints.md#scoped-constraints).
