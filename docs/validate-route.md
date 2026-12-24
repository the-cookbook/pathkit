# validateRoute()

Validates route patterns before runtime usage.

## Signature

```ts
declare const validateRoute: (route: string, options?: ConstraintOptions) => void;
```

Pass `constraints` to validate routes that use [scoped constraints](custom-constraints.md#scoped-constraints).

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

## What It Checks

`validateRoute()` throws a `PathKitError` when:

- the route cannot be parsed (`invalid-pattern`), as in `/users/{id`
- a constraint is neither scoped nor registered (`unknown-constraint`)
- a constraint's parameters are invalid (`invalid-constraint`), as in `{id:range(a,b)}`, or a `regex()` pattern is not a valid regular expression, as in `{id:regex([)}`

An error thrown by a custom constraint's `verify()` becomes a `PathKitError` with code `invalid-constraint`, or keeps its code when it is a `PathKitError`. The route is added to its message.

It does not check what only `match()` needs. There, a param name must be a JavaScript identifier, so `validateRoute('/users/{user-id}')` passes while `match('/users/{user-id}')` throws. A `regex()` pattern is checked on its own, while `match()` also puts it in the route's regular expression: `validateRoute('/users/{id:regex((?<id>\\d+))}')` passes, and `match()` throws because the group name `id` is used twice. See [Error Handling](errors.md).
