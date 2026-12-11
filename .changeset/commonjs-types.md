---
'@cookbook/pathkit': patch
---

TypeScript projects that compile to CommonJS with `moduleResolution` set to `node16` or `nodenext` can import pathkit. `require` now resolves to `.d.cts` types; before, it resolved to the `.d.ts` types, which describe ES modules in this package, and TypeScript reported error TS1479.
