---
'@cookbook/pathkit': patch
---

The published build is now minified. Exported functions and classes keep their names, so `fn.name`, `PathKitError` in logs and stack frames read as before. Gzipped, the ESM build takes 7.6 KB (1.1.0: 7.1 KB), including the new `hex` and `length` constraints.
