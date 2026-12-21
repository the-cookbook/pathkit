---
'@cookbook/pathkit': patch
---

`match()` runs in linear time on routes that hold several params in one segment, such as `/{name}.{ext}`, `/{slug}-{id}` or `/{*path}.{ext}`. On such a route, the regex used to try every split of the segment, so a crafted path could take seconds or more to match (ReDoS). Matches and params are unchanged, and these routes match ordinary paths about as fast as before.
