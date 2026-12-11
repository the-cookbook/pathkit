import { bench, describe } from 'vitest';
import { compile as p2rCompile } from 'path-to-regexp';

import { compile } from './pathkit';
import { assertSameOutput, longSegments } from './fixtures';

// path-to-regexp does not prune, so pathkit builds with `prune: false` wherever the outputs agree
// without it. The omitted optional parameter needs pruning to drop the slash before it.
const noPrune = { prune: false } as const;

// Routes typed as `string` build with loose params, so one table can hold every scenario.
const scenarios = [
  {
    name: 'single parameter',
    pathkit: compile<string>('/users/{id}', noPrune),
    p2r: p2rCompile('/users/:id', { encode: false }),
    params: { id: '42' },
  },
  {
    name: 'multiple parameters',
    pathkit: compile<string>('/users/{id}/posts/{postId}', noPrune),
    p2r: p2rCompile('/users/:id/posts/:postId', { encode: false }),
    params: { id: '42', postId: 'hello-world' },
  },
  {
    name: 'optional parameter (omitted)',
    pathkit: compile<string>('/search/{term?}'),
    p2r: p2rCompile('/search{/:term}', { encode: false }),
    params: {},
  },
  {
    name: 'wildcard',
    pathkit: compile<string>('/files/{*path}', noPrune),
    p2r: p2rCompile('/files/*path', { encode: false }),
    params: { path: 'a/b/c' },
  },
  {
    name: 'long wildcard (50 segments)',
    pathkit: compile<string>('/files/{*path}', noPrune),
    p2r: p2rCompile('/files/*path', { encode: false }),
    params: { path: longSegments.join('/') },
  },
  {
    name: 'custom delimiter',
    pathkit: compile<string>('events.{namespace}.{action}', { ...noPrune, delimiter: '.' }),
    p2r: p2rCompile('events.:namespace.:action', { encode: false, delimiter: '.' }),
    params: { namespace: 'orders', action: 'created' },
  },
  {
    name: 'encoded parameters',
    pathkit: compile<string>('/users/{id}/posts/{postId}', { ...noPrune, encode: true }),
    p2r: p2rCompile('/users/:id/posts/:postId'),
    params: { id: 'john doe', postId: 'a/b?c' },
  },
];

for (const scenario of scenarios) {
  assertSameOutput(scenario.name, scenario.pathkit(scenario.params), scenario.p2r(scenario.params));

  describe(`compile: ${scenario.name}`, () => {
    bench('pathkit', () => {
      scenario.pathkit(scenario.params);
    });

    bench('path-to-regexp', () => {
      scenario.p2r(scenario.params);
    });
  });
}

describe('compile: pathkit prune overhead (pathkit only)', () => {
  const pruned = compile('/users/{id}/posts/{postId}');
  const unpruned = compile('/users/{id}/posts/{postId}', { prune: false });
  const params = { id: '42', postId: 'hello-world' };

  bench('prune: all (default)', () => {
    pruned(params);
  });

  bench('prune: false', () => {
    unpruned(params);
  });
});

describe('compile: constraint overhead (pathkit only)', () => {
  const plain = compile('/users/{id}');
  const int = compile('/users/{id:int}');
  const intRange = compile('/users/{id:int:range(1,100)}');

  bench('no constraint', () => {
    plain({ id: 42 });
  });

  bench('int', () => {
    int({ id: 42 });
  });

  bench('int + range(1,100)', () => {
    intRange({ id: 42 });
  });
});
