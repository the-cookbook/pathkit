# Migrating from v1

v2 changes behavior in the places below. Everything else is unchanged, including error codes, option defaults and the error messages not listed here.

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

---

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

`compile()` and `match()` infer their params from a literal route (see [Type Inference](type-inference.md)). Code that type-checked in v1 can now fail to type-check when:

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

`int`, `min`, `max` and `range` now check, in `compile()` and in strict `match()`, that a value is written as plain digits, as their match patterns already did in a non-strict `match()` (see [Number Formats](constraints.md#number-formats)). Values that v1 accepted there now throw `constraint-violation`:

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
