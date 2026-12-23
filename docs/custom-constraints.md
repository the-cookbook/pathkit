# Custom Constraints

Custom constraints are registered globally at runtime.

A custom constraint must be created using `createConstraint`.

Register a custom constraint before creating the routes that use it: `compile()` and `match()` look up constraints once, when they create the route.

- [`createConstraint`](#createconstraint)
- [registerConstraint()](#registerconstraint)
- [unregisterConstraint()](#unregisterconstraint)
- [hasConstraint()](#hasconstraint)
- [getConstraint()](#getconstraint)
- [resetConstraints()](#resetconstraints)
- [Scoped Constraints](#scoped-constraints)

---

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
