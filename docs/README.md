# pathkit documentation

Start with the [README](../README.md) for installation, the route syntax and a comparison with `path-to-regexp`.

- [`compile()`](compile.md): Build a path from params, and the compile options.
- [`match()`](match.md): Read params from a path, and the match options.
- [`tokenize()`](tokenize.md): Parse a route into its segments.
- [`validateRoute()`](validate-route.md): Check a route and its constraints without building a matcher.
- [Built-in Constraints](constraints.md): Every built-in constraint, with its parameters.
- [Custom Constraints](custom-constraints.md): Write, register and scope your own constraints.
- [Type Inference](type-inference.md): How pathkit types params from the route string.
- [TypeScript](typescript.md): The types pathkit exports.
- [Error Handling](errors.md): `PathKitError`, its codes, and what each function throws.
- [Migrating from v1](migrating-from-v1.md): What changed in pathkit 2.
- [Migrating from `path-to-regexp`](migrating-from-path-to-regexp.md): Move routes, options and calls over from `path-to-regexp` v6, v8 and v9.
