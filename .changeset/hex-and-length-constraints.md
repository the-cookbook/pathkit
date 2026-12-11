---
'@cookbook/pathkit': minor
---

New built-in constraints:

- `hex` matches hexadecimal digits in either case (`[0-9a-fA-F]+`), for hashes, ObjectIds and colors. The value never includes a `0x` prefix; write it in the route, as in `/tx/0x{hash:hex}`. It takes strings only, since `compile()` would print the number `255` as `'255'`, which reads as `0x255`; its params are typed `string`.
- `length(n)` checks that a value has exactly `n` characters, as in `{id:hex:length(24)}` for a MongoDB ObjectId. Like `minlength` and `maxlength`, it brings no pattern of its own.
