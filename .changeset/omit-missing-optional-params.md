---
'@cookbook/pathkit': major
---

`match()` leaves optional params that did not match out of `params`, as `JSON.stringify` would, instead of returning them as `undefined`. Matching `/search/{term?}` against `/search` now returns `params: {}` (before: `{ term: undefined }`), so `'term' in params` is `false` and `Object.keys(params)` no longer lists it. Reading `params.term` still gives `undefined`.
