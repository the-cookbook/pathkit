// Minifying can rename classes and drop the names that `const` declarations give functions, which users
// see in `fn.name`, `util.inspect` and stack headers. Every exported function must keep a public name,
// the same in the ESM and CJS builds.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const entries = ['index', 'compile', 'match', 'tokenize', 'validate-route', 'constraints/index'];

const namesOf = (module) =>
  Object.entries(module)
    .filter(([, value]) => typeof value === 'function')
    .map(([key, value]) => `${key}:${value.name}`)
    .sort();

const publicNames = new Set(Object.keys(await import('../dist/index.js')));
const failures = [];

for (const entry of entries) {
  const esm = namesOf(await import(`../dist/${entry}.js`));
  const cjs = namesOf(require(`../dist/${entry}.cjs`));

  for (const pair of new Set([...esm, ...cjs])) {
    const name = pair.slice(pair.indexOf(':') + 1);

    if (!publicNames.has(name)) {
      failures.push(`dist/${entry}: export '${pair}' lost its public name`);
    }
  }

  if (esm.join() !== cjs.join()) {
    failures.push(`dist/${entry}: ESM names ${esm.join()} differ from CJS names ${cjs.join()}`);
  }
}

if (failures.length) {
  throw new Error(failures.join('\n'));
}
