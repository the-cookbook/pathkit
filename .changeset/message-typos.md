---
'@cookbook/pathkit': patch
---

Correct typos in three error messages:

- `regex`: `failed to match the regular expression [a-z]+'` loses its stray `'`.
- `minlength` and `maxlength`: `must have min legth of 3 chars` reads `must have a min length of 3 chars` (and `a max length` for `maxlength`).
- `minlength` and `maxlength` params: `requires a value greather or equal to 1` reads `requires a value greater than or equal to 1`.
