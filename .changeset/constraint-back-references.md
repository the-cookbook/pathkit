---
'@cookbook/pathkit': patch
---

`match()` returns the same matches as 2.0.0 again on routes with several params in one segment when a constraint pattern refers back to a param, as in `/{a}-{b}/{c:regex(\k<a>)}`, or a custom constraint pattern leaves a `[` class open. On such a route, 2.0.1 could reject a path that 2.0.0 matched.
