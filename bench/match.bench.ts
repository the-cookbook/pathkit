import { bench, describe } from 'vitest';
import { match as p2rMatch } from 'path-to-regexp';

import { match } from './pathkit';
import { assertEquivalent, longPath } from './fixtures';

const scenarios = [
  {
    name: 'static route',
    pathkit: match('/health'),
    p2r: p2rMatch('/health', { decode: false }),
    input: '/health',
  },
  {
    name: 'single parameter',
    pathkit: match('/users/{id}'),
    p2r: p2rMatch('/users/:id', { decode: false }),
    input: '/users/42',
  },
  {
    name: 'multiple parameters',
    pathkit: match('/users/{id}/posts/{postId}'),
    p2r: p2rMatch('/users/:id/posts/:postId', { decode: false }),
    input: '/users/42/posts/hello-world',
  },
  {
    name: 'optional parameter (omitted)',
    pathkit: match('/search/{term?}'),
    p2r: p2rMatch('/search{/:term}', { decode: false }),
    input: '/search',
  },
  {
    name: 'wildcard',
    pathkit: match('/files/{*path}'),
    p2r: p2rMatch('/files/*path', { decode: false }),
    input: '/files/a/b/c',
  },
  {
    name: 'long wildcard (50 segments)',
    pathkit: match('/files/{*path}'),
    p2r: p2rMatch('/files/*path', { decode: false }),
    input: longPath,
  },
  {
    name: 'custom delimiter',
    pathkit: match('events.{namespace}.{action}', { delimiter: '.' }),
    p2r: p2rMatch('events.:namespace.:action', { decode: false, delimiter: '.' }),
    input: 'events.orders.created',
  },
  {
    name: 'decoded parameter',
    pathkit: match('/users/{name}', { decode: true }),
    p2r: p2rMatch('/users/:name'),
    input: '/users/John%20Doe',
  },
  {
    name: 'failed match',
    pathkit: match('/users/{id}/posts/{postId}'),
    p2r: p2rMatch('/users/:id/posts/:postId', { decode: false }),
    input: '/products/42',
  },
];

for (const scenario of scenarios) {
  assertEquivalent(scenario.name, scenario.pathkit(scenario.input), scenario.p2r(scenario.input));

  describe(`match: ${scenario.name}`, () => {
    bench('pathkit', () => {
      scenario.pathkit(scenario.input);
    });

    bench('path-to-regexp', () => {
      scenario.p2r(scenario.input);
    });
  });
}

describe('match: constraint overhead (pathkit only)', () => {
  const plain = match('/users/{id}');
  const int = match('/users/{id:int}');
  const intRange = match('/users/{id:int:range(1,100)}');

  bench('no constraint', () => {
    plain('/users/42');
  });

  bench('int', () => {
    int('/users/42');
  });

  bench('int + range(1,100)', () => {
    intRange('/users/42');
  });
});

describe('match: constraint rejection (pathkit only)', () => {
  const int = match('/users/{id:int}');
  const intRange = match('/users/{id:int:range(1,100)}');

  bench('int, rejected by the route pattern', () => {
    int('/users/abc');
  });

  bench('range, rejected by validation', () => {
    intRange('/users/500');
  });
});
