---
'@cookbook/pathkit': major
---

Numeric constraints take numbers written as plain digits only, in `compile()` and strict `match()` as in their match patterns, so every path `compile()` builds is one `match()` accepts.

- `int` rejects non-integers such as `3.14` and `'1.5'`, integers written in other forms such as `'1e3'`, `'0x10'`, `' 42'` and `'+5'`, numbers from `1e21` on (which print as `1e+21`), and `true`. `compile('/users/{id:int}')` used to build `/users/3.14` and `/users/0x10`.
- `min`, `max` and `range` reject other forms such as `'0x10'`, `'1e3'`, `'5.'`, `' 3'` and `Infinity`, numbers that print in exponent form, and booleans. `compile('/a/{n:min(1)}')` used to build `/a/0x10` and `/a/Infinity`, which `match()` rejects.
- `int`, `min`, `max` and `range` reject an empty value, as `decimal` did: `match('/x/{n:regex(\\d*):int}')('/x/')` no longer matches with `n: ''`, and a strict `match('/x/{*n:int}')` throws for `/x/`. Optional params with an empty value are not checked by their constraints.
- These values throw `constraint-violation` with `must be an integer written as plain digits (like 42 or -7)` or `must be a number written as plain digits (like 42 or -1.5)`. `decimal`, which already rejected them, now uses the second message for them instead of `must be a decimal number`. Values that are not numbers at all keep their previous messages.

Plain digits are the only form that `Number()`, `parseInt()`, `parseFloat()` and `BigInt()` read the same way. For hex IDs, use the new `hex` constraint.
