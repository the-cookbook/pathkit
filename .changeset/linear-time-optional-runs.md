---
'@cookbook/pathkit': patch
---

`match()` runs in linear time on more routes with two to four optional segments in a row before another param, such as `/{*a}/{b?}/{c?}-{d}`, `/{a}/{b:int?}/{c?}-{d}`, `/{a}x/{b?}/{c?}-{d}` or `/{a?}/{b?}-{c}`. On such a route, a crafted path could take quadratic time to match. A longer run can still take quadratic time, and so can these routes when they also need named groups on Node.js 20 and 22. Matches and params are unchanged.
