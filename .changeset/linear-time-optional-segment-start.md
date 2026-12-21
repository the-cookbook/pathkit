---
'@cookbook/pathkit': patch
---

`match()` runs in linear time on routes that start a segment with an optional param followed by text and another param, such as `/{a?}-{b}`, `/{a?}-{b?}-{c}` or `/x/{a?}.{b}`. On such a route, a crafted path could still take quadratic time to match. When the route also needs named groups, as with a `uuid` or `hex` constraint (`/{a?}-{b}/{id:uuid}`), this needs a runtime with duplicate named groups, such as Node.js 24; on Node.js 20 and 22 those routes keep their 2.0.1 timing. Matches and params are unchanged.
