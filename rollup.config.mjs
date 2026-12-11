import resolve from '@rollup/plugin-node-resolve';
import terser from '@rollup/plugin-terser';
import typescript from '@rollup/plugin-typescript';
import dts from 'rollup-plugin-dts';
import ts from 'typescript';

const external = [/^node:/];

const entries = {
  index: 'src/index.ts',
  compile: 'src/compile.ts',
  match: 'src/match.ts',
  tokenize: 'src/tokenize.ts',
  'validate-route': 'src/validate-route.ts',
  'constraints/index': 'src/constraints/index.ts',
};

// Minifying keeps the public names, which users see in `fn.name`, stack frames and `util.inspect`;
// keeping every name grows the bundle several times as much (measured). Top-level compression stays
// off, since in CJS output it inlines each export into its `exports` assignment and drops its name.
const program = ts.createProgram(Object.values(entries), {});
const checker = program.getTypeChecker();
const publicNames = Object.values(entries).flatMap((file) =>
  checker
    .getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(file)))
    .map((symbol) => symbol.name),
);
const publicName = new RegExp(`^(?:${publicNames.join('|')})$`);

const minified = { compact: true, generatedCode: 'es2015', minifyInternalExports: true };

const declarationEntries = Object.fromEntries(
  Object.keys(entries).map((name) => [name, `dist/types/${name}.d.ts`]),
);

export default [
  {
    input: entries,
    external,
    output: [
      {
        dir: 'dist',
        format: 'esm',
        sourcemap: true,
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        ...minified,
      },
      {
        dir: 'dist',
        format: 'cjs',
        sourcemap: true,
        exports: 'named',
        entryFileNames: '[name].cjs',
        chunkFileNames: 'chunks/[name]-[hash].cjs',
        ...minified,
      },
    ],
    plugins: [
      resolve({ preferBuiltins: true }),
      typescript({
        tsconfig: './tsconfig.build.json',
        declaration: true,
        declarationDir: 'dist/types',
      }),
      terser({
        ecma: 2022,
        keep_classnames: publicName,
        keep_fnames: publicName,
        compress: { passes: 2, toplevel: false },
        format: { comments: false },
      }),
    ],
  },
  {
    input: declarationEntries,
    // CommonJS consumers get `.d.cts` types: `.d.ts` files in this `"type": "module"` package describe ES modules.
    output: [
      { dir: 'dist', format: 'esm', entryFileNames: '[name].d.ts' },
      {
        dir: 'dist',
        format: 'esm',
        entryFileNames: '[name].d.cts',
        chunkFileNames: '[name]-[hash].d.cts',
      },
    ],
    plugins: [dts()],
  },
];
