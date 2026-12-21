---
'@cookbook/pathkit': patch
---

`match()` runs in linear time on routes that start a segment with an optional param followed by text and another param, such as `/{a?}-{b}`, `/{a?}-{b?}-{c}` or `/x/{a?}.{b}`. On such a route, a crafted path could still take quadratic time to match. Matches and params are unchanged.
