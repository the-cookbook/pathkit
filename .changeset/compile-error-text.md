---
'@cookbook/pathkit': patch
---

A route whose regex fails to compile, such as one where a constraint pattern names a group after a param, reports the same error as in 2.0.0 again. 2.0.1 showed its rewritten regex in the message.
