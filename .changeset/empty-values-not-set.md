---
'@cookbook/pathkit': patch
---

An empty value of an optional param counts as not set, so its constraints are not checked, as they never were for params without constraints.

- `compile()` leaves out an optional param given `''` or an array that joins to `''`: `compile('/page/{id:uuid?}')({ id: '' })` now builds `/page` instead of throwing. A custom `encode` function still receives the empty value.
- `match()` leaves out an optional param with constraints that matched empty text, as a wildcard can in strict mode: `match('/posts/{*page:decimal?}', { strict: true })('/posts/')` now matches with `params: {}` instead of throwing, and `{*page:int?}` no longer gives `page: ''`, which its `` `${number}` `` type does not allow.
