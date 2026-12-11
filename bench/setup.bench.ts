import { bench, describe } from 'vitest';
import { compile as p2rCompile, match as p2rMatch, parse as p2rParse } from 'path-to-regexp';

import { compile, match, tokenize } from './pathkit';

describe('setup: parse a route pattern', () => {
  bench('pathkit tokenize()', () => {
    tokenize('/users/{id}/posts/{postId}');
  });

  bench('path-to-regexp parse()', () => {
    p2rParse('/users/:id/posts/:postId');
  });
});

describe('setup: create a matcher', () => {
  bench('pathkit match()', () => {
    match('/users/{id}/posts/{postId}');
  });

  bench('path-to-regexp match()', () => {
    p2rMatch('/users/:id/posts/:postId');
  });
});

describe('setup: create a path builder', () => {
  bench('pathkit compile()', () => {
    compile('/users/{id}/posts/{postId}');
  });

  bench('path-to-regexp compile()', () => {
    p2rCompile('/users/:id/posts/:postId');
  });
});
