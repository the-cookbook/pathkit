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

With `strict: true`, constraint validation errors are thrown instead of being converted into failed matches. Strict mode also splits the path without constraint patterns, so a route can match different paths (see [Strict Match](match.md#strict-match)).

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
