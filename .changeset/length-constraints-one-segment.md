---
'@cookbook/pathkit': major
---

`minlength` and `maxlength` no longer let a param span slashes in a non-strict `match()`. Their match pattern was `.*`, so `match('/u/{name:minlength(3)}')('/u/abc/def')` matched with `name: 'abc/def'`, while strict mode did not match. They now bring no pattern of their own: the param matches one segment, or the pattern of another constraint, such as `{sha:hex:minlength(7)}`. The `.*` pattern also let a `maxlength` param match an empty value, so `match('/u/{name:maxlength(5)}')('/u/')` matched with `name: ''`. It no longer matches, as in strict mode.
