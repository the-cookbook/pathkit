---
'@cookbook/pathkit': patch
---

`match()` runs in linear time on routes with a wildcard after another param, in the same segment or the next one, such as `/{a}-{*b}`, `/{*a}.{*b}`, `/{*a}/{*b}` or `/{a}/{b?}-{*c}`. On such a route, a crafted path could take quadratic time to match. Matches and params are unchanged.
