---
'@cookbook/pathkit': patch
---

Faster matching, path building and route setup, with the same results and error messages. Measured against 1.1.0 on Node 22: matching is up to 3.2x faster, building paths 1.6x to 5.5x faster, creating a matcher or builder 1.3x to 1.8x faster, and a match rejected by a constraint about 50x faster. Every benchmark row is also faster than path-to-regexp 9.0.1.
