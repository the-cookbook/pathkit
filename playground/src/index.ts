import {
  compile,
  match,
  createConstraint,
  registerConstraint,
  resetConstraints,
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

const emptyRequiredParams: [string, Parameters<ReturnType<typeof compile>>[0], string][] = [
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

resetConstraints();

console.log('Playground checks passed');
