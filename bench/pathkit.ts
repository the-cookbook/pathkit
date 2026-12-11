import type * as PathKit from '../src';

// Loads the build natively, as consumers do (vite's transform of `src` adds per-call overhead).
// A non-literal specifier keeps typechecking independent of the build.
const entry = '../dist/index.js';

export const { compile, match, tokenize } = (await import(entry)) as typeof PathKit;
