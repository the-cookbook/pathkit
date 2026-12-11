// Minifying can rename classes and drop the names that `const` declarations give functions, which users
// see in `fn.name`, `util.inspect` and stack headers. Every exported function must keep a public name,
// the same in the ESM and CJS builds.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { URL } from 'node:url';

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

// Every file the exports map names must exist. CommonJS consumers read the `.d.cts` types, which
// must import only `.d.cts` files: a `.d.ts` file in this `"type": "module"` package is an ES module.
const { exports: exportMap } = require('../package.json');

for (const conditions of Object.values(exportMap)) {
  const files =
    typeof conditions === 'string'
      ? [conditions]
      : Object.values(conditions).flatMap(Object.values);

  for (const file of files) {
    if (!existsSync(new URL(`../${file}`, import.meta.url))) {
      failures.push(`package.json exports '${file}', which the build did not write`);
    }
  }
}

const dist = new URL('../dist/', import.meta.url);

for (const file of readdirSync(dist, { recursive: true })) {
  if (!file.endsWith('.d.cts')) {
    continue;
  }

  for (const [, specifier] of readFileSync(new URL(file, dist), 'utf8').matchAll(
    /from '(\.[^']+)'/g,
  )) {
    const target = new URL(specifier.replace(/\.cjs$/, '.d.cts'), new URL(file, dist));

    if (!specifier.endsWith('.cjs') || !existsSync(target)) {
      failures.push(`dist/${file}: imports '${specifier}', which is not a .d.cts file`);
    }
  }
}

if (failures.length) {
  throw new Error(failures.join('\n'));
}
