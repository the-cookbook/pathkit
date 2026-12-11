---
'@cookbook/pathkit': major
---

`PathKitError` is named `'PathKitError'`: `error.name`, `String(error)` and the first line of its stack read `PathKitError: ...` instead of `Error: ...`. Messages, codes and `instanceof` checks are unchanged. Where `instanceof` fails, as when an app loads both the ES module and the CommonJS build, `error.name === 'PathKitError'` and `error.code` still recognize pathkit errors.
