---
'@cookbook/pathkit': patch
---

The published build is now minified. Exported functions and classes keep their names, so `fn.name`, `PathKitError` in logs and stack frames read as before. Gzipped, the ESM build stays at the 1.1.0 size (7.1 KB) despite the new code.
