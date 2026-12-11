---
'@cookbook/pathkit': major
---

`match()` matches the text before an optional param as written, as `compile()` writes it, so it matches every path `compile()` builds from such a route. Only a delimiter before an optional param is still left out with it.

- `match('/users{id?}')` matches `/users` and `/users42`. It used to reject `/users` and match `/user`.
- `match('/file.{ext?}')` matches `/file.` and `/file.js`, the paths `compile()` builds, and no longer matches `/file`. `match('/search-{term?}')` likewise matches `/search-` and no longer matches `/search`.
