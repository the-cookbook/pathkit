# Built-in Constraints

Constraints validate parameter values during `compile()` and `match()`.

Each constraint can also provide:

- `verify()` to validate the route constraint configuration itself
- `toRegExp()` to generate the pattern a non-strict `match()` uses to find the value. A strict `match()` splits the param like an unconstrained one and leaves the check to the constraint
- `prepare()`, optionally, to parse the constraint configuration once per route

---

- [ConstraintValidation API](#constraintvalidation-api)
- [`decimal`](#decimal)
- [`int`](#int)
- [`uuid`](#uuid)
- [`hex`](#hex)
- [`min`](#min)
- [`max`](#max)
- [`range`](#range)
- [Number Formats](#number-formats)
- [`minlength`](#minlength)
- [`maxlength`](#maxlength)
- [`length`](#length)
- [`list`](#list)
- [`regex`](#regex)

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

Constraint patterns are part of the route's regular expression, so with the default `sensitive: false` they ignore case. The value is then checked as it appears in the path, and the built-in checks compare exactly: `{role:list(admin|member)}` does not match `/ADMIN`. See [sensitive](match.md#sensitive).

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
- The argument must be an integer, such as `min(-5)`. `min(1.5)` throws `invalid-constraint`; for a decimal bound, use `range`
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
- The argument must be an integer, such as `max(100)`. `max(1.5)` throws `invalid-constraint`; for a decimal bound, use `range`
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

- `min` and `max` are required. Each is read with `Number()`, so it can be a decimal, as in `range(0.5,2.5)`, or a form such as `0x10` or `1e3`. An empty bound reads as 0: `range(,100)` is `range(0,100)`
- A range whose `min` is greater than its `max`, such as `range(100,1)`, never matches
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
- Any other format: a [custom constraint](custom-constraints.md) or `regex(...)`, whose pattern `compile()` and `match()` both follow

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
- In a non-strict `match()`, a pattern that matches the delimiter lets the param span segments: `/f/{p:regex(.+)}` matches `/f/a/b` with `p: 'a/b'`. A strict `match()` keeps the param within one segment, so the same path does not match
- For cross-segment matching, use a wildcard parameter instead
- The `regex` constraint pattern should be provided as a raw regex source, without the conventional JavaScript regex delimiters `/.../`.

  Example:

  ```txt
  /posts/{slug:regex(/[a-z0-9-]+/)} // WRONG: the slashes become part of the pattern
  /posts/{slug:regex([a-z0-9-]+)} // CORRECT
  ```
