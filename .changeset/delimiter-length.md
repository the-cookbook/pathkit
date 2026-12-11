---
'@cookbook/pathkit': patch
---

`match()` handles a `delimiter` that is not one character long:

- With a longer delimiter such as `'::'`, `match('a::{id}', { delimiter: '::' })` matches `a::b`, which `compile()` builds. It used to require a trailing `:`. A param value may contain part of the delimiter, such as `b:c`, but not end with it.
- With an empty delimiter, a route no longer makes its last character optional: `match('/users', { delimiter: '' })` no longer matches `/user`.
