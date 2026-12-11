---
'@cookbook/pathkit': patch
---

`range` matches negative values in a non-strict `match()`: `match('/t/{n:range(-20,40)}')('/t/-5')` used to fail, although `compile()` built that path and strict mode matched it.
