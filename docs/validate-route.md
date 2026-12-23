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
