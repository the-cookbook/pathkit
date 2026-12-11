---
'@cookbook/pathkit': patch
---

Faster matching, path building and route setup. Measured against 1.1.0 on Node 22: matching is 1.2x to 3.8x faster, building paths 1.5x to 7.9x faster, creating a matcher or builder 1.3x to 1.8x faster, and a match rejected by a constraint's validation about 70x faster. A path rejected by a constraint's pattern is rejected as fast as before. Against path-to-regexp 9.0.1, every benchmark row is faster on Node 22, and every row but matching with a custom delimiter, which runs at parity, on Node 20.
