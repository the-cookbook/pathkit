---
'@cookbook/pathkit': patch
---

An option given as `undefined`, such as `match(route, { trailing: config.trailing })`, keeps its default. Before, it replaced the default: `trailing: undefined` turned trailing delimiters off, `prune: undefined` turned pruning off, and `delimiter: undefined` made `compile()` throw a `TypeError` and `match()` never match. The option types now accept `undefined` also with `exactOptionalPropertyTypes`.
