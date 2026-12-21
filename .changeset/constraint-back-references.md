---
'@cookbook/pathkit': patch
---

`match()` returns the same matches as 2.0.0 again on routes with several params in one segment when a constraint pattern refers back to a param, as in `/{a}-{b}/{c:regex(\k<a>)}`, when a custom constraint pattern reaches past its own group (an open `[` class or an unclosed lookbehind), or when a param name holds `>`. On such a route, 2.0.1 could reject a path that 2.0.0 matched, match one it rejected, return different params, or fail to build a matcher that 2.0.0 built.
