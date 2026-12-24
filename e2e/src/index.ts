import {
  compile,
  match,
  createConstraint,
  registerConstraint,
  resetConstraints,
  validateRoute,
  PathKitError,
  type CompileParams,
  type DecodeParam,
  type InferCompileParams,
  type WildcardFormat,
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

// v2: text before an optional param is matched as compile() writes it; only the delimiter is left out.
for (const [route, params] of [
  ['/users{id?}', {}],
  ['/users{id?}', { id: '42' }],
  ['/file.{ext?}', {}],
  ['/file.{ext?}', { ext: 'js' }],
  ['/search/{term?}', {}],
] as const) {
  const path = compile<string>(route)(params);

  assertEqual(
    match(route)(path),
    { match: true, path, params },
    `match() should match ${path}, which compile() builds from ${route}`,
  );
}
assertEqual(
  match('/users{id?}')('/user'),
  { match: false, params: null },
  'match() should keep the text before an optional param',
);
assertEqual(
  match('/file.{ext?}')('/file'),
  { match: false, params: null },
  'match() should keep a separator that is not the delimiter',
);
assertEqual(
  match('a::{id}', { delimiter: '::' })(compile('a::{id}', { delimiter: '::' })({ id: 'b:c' })),
  { match: true, path: 'a::b:c', params: { id: 'b:c' } },
  'match() should match what compile() builds with a two-character delimiter',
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

// v2: numeric params take plain digits only, so every path compile() builds is one match() accepts.
for (const id of [3.14, '1e3', '0x10', ' 42']) {
  assertThrows(
    () => {
      compile<string>('/users/{id:int}')({ id });
    },
    `[Constraint] Parameter "id" must be an integer written as plain digits (like 42 or -7), instead got '${String(id)}'`,
    `compile() should reject ${String(id)} for an int param`,
  );
}

assertThrows(
  () => {
    compile('/items/{n:min(1)}')({ n: '0x10' });
  },
  `[Constraint] Parameter "n" must be a number written as plain digits (like 42 or -1.5), instead got '0x10'`,
  'compile() should reject hex text for a min param',
);

assertEqual(
  match('/temp/{n:range(-5,5)}')('/temp/-3'),
  { match: true, path: '/temp/-3', params: { n: '-3' } },
  'match() should match negative values for range',
);

// v2: matched numeric params are numeric text, so they pass back into compile().
const issueRoute = '/projects/{projectId:int}/issues/{issueId:int}';
const issue = match(issueRoute)('/projects/12/issues/99');

if (issue.match) {
  const projectId: `${number}` = issue.params.projectId;

  assertEqual(
    compile(issueRoute)(issue.params),
    '/projects/12/issues/99',
    'matched params should build the same path',
  );
  assertEqual(projectId, '12', 'match() should type int params as numeric text');
}

// v2: hex and length constraints.
const objectIdRoute = '/orders/{id:hex:length(24)}';

assertEqual(
  match(objectIdRoute)('/orders/507f1f77bcf86cd799439011'),
  {
    match: true,
    path: '/orders/507f1f77bcf86cd799439011',
    params: { id: '507f1f77bcf86cd799439011' },
  },
  'hex:length(24) should match an ObjectId',
);
assertEqual(
  match(objectIdRoute)('/orders/507f1f77bcf86cd79943901'),
  { match: false, params: null },
  'hex:length(24) should reject a shorter id',
);
assertEqual(
  compile('/tx/0x{hash:hex}')({ hash: '1a2B' }),
  '/tx/0x1a2B',
  'hex should build paths with the prefix in the route',
);
assertThrows(
  () => {
    compile<string>('/tx/0x{hash:hex}')({ hash: 255 });
  },
  `[Constraint] Parameter "hash" must be a string of hexadecimal digits, instead got 'number'`,
  'hex should reject numbers',
);

const hexTypeErrors = (): void => {
  // @ts-expect-error: hex takes strings only
  compile('/tx/0x{hash:hex}')({ hash: 255 });
};

void hexTypeErrors;

// v2: minlength and maxlength keep a param within one segment.
assertEqual(
  match('/u/{name:minlength(3)}')('/u/abc/def'),
  { match: false, params: null },
  'minlength should not match across a slash',
);
assertEqual(
  match('/u/{name:maxlength(5)}')('/u/'),
  { match: false, params: null },
  'maxlength should not match an empty value',
);

// v2: empty values and constraint patterns.
assertEqual(
  compile('/page/{id:uuid?}')({ id: '' }),
  '/page',
  'compile() should leave out an empty optional param without checking its constraints',
);
assertEqual(
  match('/posts/{*page:decimal?}', { strict: true })('/posts/'),
  { match: true, path: '/posts/', params: {} },
  'match() should leave out an empty optional param without checking its constraints',
);
assertEqual(
  match('/x/{n:regex(\\d*):int}')('/x/'),
  { match: false, params: null },
  'int should reject an empty value',
);
assertThrows(
  () => {
    match('/a/{x:regex(?:abc)}');
  },
  'Invalid regular expression: /^/a/(?<x>?:abc)/?$/i: Nothing to repeat',
  'match() should reject a constraint pattern that starts with ?',
);
assertThrows(
  () => {
    match('/{my-name}');
  },
  "[Match] Parameter name 'my-name' is not a valid JavaScript identifier.",
  'match() should reject a param name that is not a JavaScript identifier',
);
assertEqual(
  compile('/{my-name}')({ 'my-name': 'v' }),
  '/v',
  'compile() should still build a route whose param name is not a JavaScript identifier',
);

assertThrows(
  () => {
    validateRoute('/u/{id:regex([)}');
  },
  'Invalid regular expression: /^(?:[)$/: Unterminated character class.\n Route: /u/{id:regex([)}',
  'validateRoute() should reject a regex() pattern that does not compile',
);
assertThrows(
  () => {
    validateRoute('/u/{id:range(a,b)}');
  },
  "[Constraint] Constraint 'range' declared for 'id' expects numeric parameters. Received: 'a', 'b'.\n Route: /u/{id:range(a,b)}",
  'validateRoute() should end a built-in message with a single period',
);

const upperCase: DecodeParam = (value) => value.toUpperCase();
const wildcardFormat: WildcardFormat = 'array';

assertEqual(
  match('/files/{*path}', { decode: upperCase, wildcardFormat })('/files/a/b'),
  { match: true, path: '/files/a/b', params: { path: ['A', 'B'] } },
  'DecodeParam and WildcardFormat should type match() options from the package root',
);

// v2: errors are named PathKitError.
try {
  match('/users/{id:unknown}');
} catch (error) {
  assertEqual(
    error instanceof PathKitError && [error.name, String(error).split(':')[0]],
    ['PathKitError', 'PathKitError'],
    'PathKitError should be named PathKitError',
  );
}

const listTypeErrors = (): void => {
  // @ts-expect-error: 1 prints as '1', which is not a listed value
  compile('/archive/{month:list(01|02|12)}')({ month: 1 });
};

void listTypeErrors;

resetConstraints();

console.log('E2E checks passed');
