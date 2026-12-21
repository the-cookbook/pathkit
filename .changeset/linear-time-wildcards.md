---
'@cookbook/pathkit': patch
---

`match()` runs in linear time on more routes with several params: a wildcard after another param in the same segment or the next one, such as `/{a}-{*b}`, `/{*a}.{*b}` or `/{*a}/{*b}`, and an optional segment between two params, such as `/{a}/{b?}-{c}` or `/{a}/{b:int?}-{c}`. On such a route, a crafted path could take quadratic time to match. A wildcard after a param keeps its timing when the delimiter has several characters. When the optional segment is a wildcard, has a constraint or has text before its delimiter, as in `/{a}x/{b?}-{c}`, and the route also needs named groups, as with a `uuid` constraint, Node.js 20 and 22 keep the previous timing. Several optional segments in a row keep it when the param before them is a wildcard, or when one of them other than the last is a wildcard, has a constraint or has text before its delimiter, as in `/{a}x/{b?}/{c?}-{d}`. Matches and params are unchanged.
