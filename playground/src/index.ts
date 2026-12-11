import {
  compile,
  match,
  createConstraint,
  registerConstraint,
  resetConstraints,
  type CompileParams,
  type InferCompileParams,
} from '@cookbook/pathkit';

const assertThrows = (callback: () => void, expectedMessage: string, message: string): void => {
  try {
    callback();
  } catch (error) {
    if (error instanceof Error && error.message === expectedMessage) {
      return;
    }

    throw new Error(
      `${message}\nExpected error: ${expectedMessage}\nActual error: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  throw new Error(`${message}\nExpected function to throw.`);
};

const assertEqual = <T>(actual: T, expected: T, message: string): void => {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);

  if (actualJson !== expectedJson) {
    throw new Error(`${message}\nExpected: ${expectedJson}\nActual: ${actualJson}`);
  }
};

const toUser = compile('/users/{id:int}');

assertEqual(toUser({ id: 42 }), '/users/42', 'compile() should generate int route');

const matchUser = match('/users/{id:int}');

assertEqual(
  matchUser('/users/42'),
  {
    match: true,
    path: '/users/42',
    params: {
      id: '42',
    },
  },
  'match() should match int route',
);

assertEqual(
  matchUser('/users/1.2'),
  {
    match: false,
    params: null,
  },
  'match() should reject decimal route',
);

assertEqual(
  matchUser('/users/abc'),
  {
    match: false,
    params: null,
  },
  'match() should reject invalid int route',
);

const emptyRequiredParams: [string, CompileParams, string][] = [
  ['/u/{id}/edit', { id: '' }, 'id'],
  ['/users/{id}', { id: '' }, 'id'],
  ['/users/{id:int}', { id: '' }, 'id'],
  ['/files/{*path}', { path: [] }, 'path'],
];

for (const [route, params, name] of emptyRequiredParams) {
  assertThrows(
    () => {
      compile(route)(params);
    },
    `[Compile] Missing required parameter: ${name}`,
    `compile() should reject an empty required parameter for ${route}`,
  );
}

assertEqual(
  compile('/search/{term?}')({ term: '' }),
  '/search',
  'compile() should keep accepting an empty optional parameter',
);

assertEqual(toUser({ id: 0 }), '/users/0', 'compile() should keep zero as a value');

assertThrows(
  () => {
    match('/users/{id:int}', { strict: true })('/users/abc');
  },
  `[Constraint] Parameter "id" must be a number, instead got 'string'`,
  'match() should throw constraint errors only in strict mode',
);

assertEqual(
  match('/users/{id:int}', { strict: true })('/users'),
  {
    match: false,
    params: null,
  },
  'match() should return a failed match when the required parameter is absent',
);

const toProductsPrice = compile('/products/{price:decimal}');

assertEqual(
  toProductsPrice({ price: 9.99 }),
  '/products/9.99',
  'compile() should generate decimal route',
);

const matchProducts = match('/products/{price:decimal}');

assertEqual(
  matchProducts('/products/29'),
  {
    match: true,
    path: '/products/29',
    params: {
      price: '29',
    },
  },
  'match() should match int route',
);

assertEqual(
  matchProducts('/products/9.99'),
  {
    match: true,
    path: '/products/9.99',
    params: {
      price: '9.99',
    },
  },
  'match() should match decimal route',
);

assertEqual(
  matchProducts('/products/abc'),
  {
    match: false,
    params: null,
  },
  'match() should reject invalid decimal route',
);

const toFile = compile('/files/{*path}');

assertEqual(
  toFile({
    path: ['users', 'john', 'avatar.png'],
  }),
  '/files/users/john/avatar.png',
  'compile() should compile wildcard arrays',
);

const matchFile = match('/files/{*path}');

assertEqual(
  matchFile('/files/users/john/avatar.png'),
  {
    match: true,
    path: '/files/users/john/avatar.png',
    params: {
      path: 'users/john/avatar.png',
    },
  },
  'match() should match wildcard paths',
);

const toCustomDelimiter = compile('.tags.{*path}', {
  delimiter: '.',
});

assertEqual(
  toCustomDelimiter({
    path: ['frontend', 'typescript', 'routing'],
  }),
  '.tags.frontend.typescript.routing',
  'compile() should join wildcard arrays with custom delimiter',
);

const matchCustomDelimiter = match('.users.{id:int}', {
  delimiter: '.',
});

assertEqual(
  matchCustomDelimiter('.users.42'),
  {
    match: true,
    path: '.users.42',
    params: {
      id: '42',
    },
  },
  'match() should support custom delimiters',
);

const slug = createConstraint({
  parse: (paramName, value) => {
    if (typeof value !== 'string') {
      throw new Error(`Parameter "${paramName}" must be a string`);
    }

    if (!/^[a-z0-9-]+$/.test(value)) {
      throw new Error(`Parameter "${paramName}" must be a valid slug`);
    }
  },
  verify: () => undefined,
  toRegExp: () => '[a-z0-9-]+',
});

registerConstraint('slug', slug);

const matchPost = match('/posts/{slug:slug}');
const toPost = compile('/posts/{slug:slug}');

assertEqual(
  matchPost('/posts/hello-world'),
  {
    match: true,
    path: '/posts/hello-world',
    params: {
      slug: 'hello-world',
    },
  },
  'custom constraints should work in match()',
);

assertEqual(
  matchPost('/posts/heiß'),
  {
    match: false,
    params: null,
  },
  'custom constraints should reject invalid unicode values in match()',
);

assertEqual(
  matchPost('/posts/Hello_World'),
  {
    match: false,
    params: null,
  },
  'custom constraints should reject invalid formatted values in match()',
);

assertEqual(
  toPost({
    slug: 'hello-world',
  }),
  '/posts/hello-world',
  'custom constraints should work in compile()',
);

assertThrows(
  () => {
    toPost({
      slug: 'heiß',
    });
  },
  'Parameter "slug" must be a valid slug',
  'custom constraints should reject invalid unicode values in compile()',
);

assertThrows(
  () => {
    toPost({
      slug: 'Hello_World',
    });
  },
  'Parameter "slug" must be a valid slug',
  'custom constraints should reject invalid formatted values in compile()',
);

// v2: param types come from the route literal.
const toTypedUser = compile('/users/{id:int}/{tab:list(posts|likes)?}');

assertEqual(toTypedUser({ id: 42 }), '/users/42', 'compile() should infer optional params');
assertEqual(
  toTypedUser({ id: '7', tab: 'likes' }),
  '/users/7/likes',
  'compile() should accept numeric text and list values',
);

const typeErrors = (): void => {
  // @ts-expect-error: unknown param
  toTypedUser({ userId: 42 });
  // @ts-expect-error: an int param takes a number
  toTypedUser({ id: true });
  // @ts-expect-error: missing required param
  toTypedUser({});
  // @ts-expect-error: value outside the list
  toTypedUser({ id: 1, tab: 'settings' });
  // @ts-expect-error: malformed route
  compile('/users/{id');
};

void typeErrors;

const typedUser = match('/users/{id:int}/{tab:list(posts|likes)?}')('/users/42/posts');

if (typedUser.match) {
  const id: string = typedUser.params.id;
  const tab: 'posts' | 'likes' | undefined = typedUser.params.tab;

  assertEqual({ id, tab }, { id: '42', tab: 'posts' }, 'match() should type params from the route');

  // @ts-expect-error: not a param of the route
  void typedUser.params.nonexistent;
}

const productParams: InferCompileParams<'/stores/{storeId:int}/{view:list(summary|details)?}'> = {
  storeId: 3,
};

assertEqual(
  compile('/stores/{storeId:int}/{view:list(summary|details)?}')(productParams),
  '/stores/3',
  'InferCompileParams should describe the params of a route',
);

const buildFromGeneric = <Route extends string>(route: Route): string =>
  compile(route as string)({ id: 1 });

assertEqual(buildFromGeneric('/items/{id}'), '/items/1', 'generic routes should build as strings');

// v2: optional params that did not match are left out.
const search = match('/search/{term?}')('/search');

assertEqual(
  search,
  { match: true, path: '/search', params: {} },
  'match() should omit unmatched optional params',
);
assertEqual(
  search.match && 'term' in search.params,
  false,
  'match() should not set a key for an unmatched optional param',
);

// v2: constraint declarations are checked when a route is created.
assertThrows(
  () => {
    compile('/users/{id:range(a,b)}');
  },
  "[Constraint] Constraint 'range' declared for 'id' expects numeric parameters. Received: 'a', 'b'.",
  'compile() should reject invalid constraint params when created',
);

assertThrows(
  () => {
    match('/users/{id:unknown}');
  },
  "[Match] Constraint 'unknown' declared for 'id' parameter is not registered.",
  'match() should reject an unknown constraint when created',
);

// v2: a route keeps the constraints it was created with.
const strictSlug = createConstraint({
  parse: () => {
    throw new Error('replaced');
  },
  verify: () => undefined,
  toRegExp: () => '.+',
});

registerConstraint('slug', strictSlug);

assertEqual(
  matchPost('/posts/hello-world').match,
  true,
  'routes created earlier should keep their constraints',
);
assertEqual(
  match('/posts/{slug:slug}')('/posts/hello-world').match,
  false,
  'routes created later should use the replaced constraint',
);

// v2: int rejects non-integers when building paths.
assertThrows(
  () => {
    compile<string>('/users/{id:int}')({ id: 3.14 });
  },
  `[Constraint] Parameter "id" must be an integer, instead got '3.14'`,
  'compile() should reject a non-integer for an int param',
);

resetConstraints();

console.log('Playground checks passed');
