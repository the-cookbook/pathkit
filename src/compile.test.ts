import compile, { type CompileOptions } from './compile';
import match from './match';
import int from './constraints/int';
import {
  createConstraint,
  hasConstraint,
  registerConstraint,
  resetConstraints,
  unregisterConstraint,
} from './constraints/registry';
import type { TypeOrArray } from './contracts';

describe('compile()', () => {
  afterEach(() => {
    resetConstraints();
    vi.doUnmock('./tokenize');
    vi.resetModules();
  });

  describe('edge cases', () => {
    it.each([
      ['/{my-name}', 'my-name'],
      ['/{a.b}', 'a.b'],
      ['/{1a}', '1a'],
    ])('should build %s, whose param name only match() rejects', (route, name) => {
      expect(compile(route)({ [name]: 'v' })).toBe('/v');
    });

    it.each([
      { name: 'a value without delimiters', params: { path: 'a' }, expected: '/files/a' },
      { name: 'a delimiter inside a value', params: { path: 'a/b' }, expected: '/files/a/b' },
      { name: 'a value starting with the delimiter', params: { path: '/a' }, expected: '/files/a' },
      { name: 'a value ending with the delimiter', params: { path: 'a/' }, expected: '/files/a' },
      {
        name: 'a doubled delimiter inside a value',
        params: { path: 'a//b' },
        expected: '/files/a/b',
      },
      { name: 'a value that is only the delimiter', params: { path: '/' }, expected: '/files' },
    ])('should prune $name', ({ params, expected }) => {
      expect(compile('/files/{*path}')(params)).toBe(expected);
    });

    it.each([
      {
        name: 'a doubled dot',
        route: 'events.{a}',
        options: { delimiter: '.' },
        params: { a: 'x..y' },
        expected: 'events.x.y',
      },
      {
        name: 'a doubled letter delimiter',
        route: 'x{a}',
        options: { delimiter: 'x' },
        params: { a: '1xx2' },
        expected: 'x1x2',
      },
      {
        name: 'a doubled delimiter that is a regex character',
        route: '|{a}',
        options: { delimiter: '|' },
        params: { a: '1||2' },
        expected: '|1|2',
      },
      {
        name: 'a doubled multi-character delimiter',
        route: 'a::{x}',
        options: { delimiter: '::' },
        params: { x: '1::::2' },
        expected: 'a::1::2',
      },
    ])('should prune $name inside a value', ({ route, options, params, expected }) => {
      expect(compile(route, options)(params)).toBe(expected);
    });

    it.each([
      {
        name: 'a letter delimiter in another case',
        route: 'x{a}',
        options: { delimiter: 'x' },
        params: { a: '1XX2' },
        expected: 'x1XX2',
      },
      {
        name: 'a partial multi-character delimiter',
        route: 'a::{x}',
        options: { delimiter: '::' },
        params: { x: '1:::2' },
        expected: 'a::1:::2',
      },
    ])('should keep $name', ({ route, options, params, expected }) => {
      expect(compile(route, options)(params)).toBe(expected);
    });

    it('should keep every delimiter when prune is false', () => {
      const options = { prune: false } as const;

      expect(compile('/files/{*path}', options)({ path: '/a//b/' })).toBe('/files//a//b/');
      expect(compile('/files/{id}/', options)({ id: 'x' })).toBe('/files/x/');
      expect(compile('/search/{term?}', options)({})).toBe('/search/');
    });

    it('should prune only what the prune option names', () => {
      expect(compile('/files/{*path}', { prune: 'trailing' })({ path: 'a//b/' })).toBe(
        '/files/a//b',
      );
      expect(compile('/files/{*path}', { prune: 'duplication' })({ path: 'a//b/' })).toBe(
        '/files/a/b/',
      );
    });

    it('should prune a doubled delimiter deep inside a long value', () => {
      const segments = Array.from({ length: 50 }, (_, i) => `segment-${String(i)}`);
      const clean = segments.join('/');
      const doubled = `${segments.slice(0, 25).join('/')}//${segments.slice(25).join('/')}`;
      const build = compile('/files/{*path}');

      expect(build({ path: clean })).toBe(`/files/${clean}`);
      expect(build({ path: doubled })).toBe(`/files/${clean}`);
    });

    it('should keep holes of a sparse wildcard array empty when encoding', () => {
      // eslint-disable-next-line no-sparse-arrays
      const path = ['a', , 'c'] as string[];

      expect(compile('/files/{*path}', { encode: true, prune: false })({ path })).toBe(
        '/files/a//c',
      );
      expect(compile('/files/{*path}', { encode: true })({ path })).toBe('/files/a/c');
    });

    it('should prune values with a multi-character delimiter', () => {
      expect(compile('a::{x}::{y}', { delimiter: '::' })({ x: '1::', y: '2' })).toBe('a::1::2');
    });

    it.each([
      {
        name: 'a custom encoder on a string value',
        route: '/u/{id}',
        options: { encode: (value: string) => value.toUpperCase() },
        params: { id: 'ab' },
        expected: '/u/AB',
      },
      {
        name: 'a boxed string',
        route: '/u/{id}',
        options: {},
        params: { id: new String('x') as unknown as string },
        expected: '/u/x',
      },
      {
        name: 'an empty optional string',
        route: '/u/{id?}',
        options: {},
        params: { id: '' },
        expected: '/u',
      },
      {
        name: 'a wildcard string that is split before encoding',
        route: '/files/{*path}',
        options: { encode: true },
        params: { path: 'a b/c' },
        expected: '/files/a%20b/c',
      },
      {
        name: 'an encoded delimiter inside a value',
        route: '/u/{id}',
        options: { encode: true },
        params: { id: 'a/b' },
        expected: '/u/a%2Fb',
      },
      {
        name: 'an encoder that appends the delimiter',
        route: '/u/{id}',
        options: { encode: (value: string) => `${value}/` },
        params: { id: 'a' },
        expected: '/u/a',
      },
    ])('should build $name', ({ route, options, params, expected }) => {
      expect(compile(route, options)(params)).toBe(expected);
    });

    it('should report an empty required string as missing', () => {
      expect(() => compile('/u/{id}')({ id: '' })).toThrow('Missing required parameter: id');
    });

    it('should validate constraints on string values', () => {
      // @ts-expect-error: tests the runtime error for input the types reject
      expect(() => compile('/u/{id:int}')({ id: 'x' })).toThrow(
        `Parameter "id" must be a number, instead got 'string'`,
      );
    });

    it('should build with an empty delimiter', () => {
      expect(compile('a{x}b', { delimiter: '' })({ x: '1' })).toBe('a1b');
    });
  });

  describe('int constraint', () => {
    it.each([3.14, '1.5', '1e3', ' 42'])('should reject %j, which is not plain digits', (id) => {
      expect(() => compile<string>('/users/{id:int}')({ id })).toThrow(
        `Parameter "id" must be an integer written as plain digits (like 42 or -7), instead got '${String(id)}'`,
      );
    });

    it('should build only paths that match() accepts', () => {
      const values = [42, -7, 0, -0, 3.14, 1e21, '01', '-0', '1.5', '1e3', ' 42', '+5', 'abc'];
      const toUser = compile<string>('/users/{id:int}');
      const matchUser = match('/users/{id:int}');

      for (const id of values) {
        let path: string;

        try {
          path = toUser({ id });
        } catch {
          continue;
        }

        expect(matchUser(path), String(id)).toEqual({
          match: true,
          path,
          params: { id: String(id) },
        });
      }
    });
  });

  describe('constraint lookup', () => {
    it('should keep the constraint resolved when the builder was created', () => {
      const toPath = compile('/users/{id:int}');

      registerConstraint(
        'int',
        createConstraint({
          parse: () => {
            throw new Error('rejected by the replacement');
          },
          verify: () => undefined,
          toRegExp: () => '\\d+',
        }),
      );

      expect(toPath({ id: 1 })).toBe('/users/1');
      // @ts-expect-error: tests the runtime error for input the types reject
      expect(() => toPath({ id: 'x' })).toThrow('Parameter "id" must be a number');
      expect(() => compile('/users/{id:int}')({ id: 1 })).toThrow('rejected by the replacement');
    });

    it('should require a constraint to be registered before the builder is created', () => {
      expect(() => compile('/users/{id:late}')).toThrow('Unknown constraint type: late');

      registerConstraint('late', int);

      expect(compile('/users/{id:late}')({ id: 1 })).toBe('/users/1');
    });

    it('should keep a constraint unregistered after the builder was created', () => {
      registerConstraint('late', int);

      const toPath = compile('/users/{id:late}');

      unregisterConstraint('late');

      expect(toPath({ id: 1 })).toBe('/users/1');
      expect(() => toPath({ id: 'x' })).toThrow('Parameter "id" must be a number');
    });

    it.each([
      { route: '/users/{id:range(a,b)}', message: "Constraint 'range' declared for 'id' expects" },
      { route: '/users/{id:range(a,b)?}', message: "Constraint 'range' declared for 'id' expects" },
      { route: '/users/{id:int:min(x)}', message: "Constraint 'min' declared for 'id' requires" },
      { route: '/users/{id:int(5)}', message: 'does not require parameter(s)' },
      { route: '/users/{id:list()}', message: 'requires a list of allowed values' },
    ])(
      'should reject invalid params of $route when the builder is created',
      ({ route, message }) => {
        expect(() => compile(route)).toThrow(message);
      },
    );

    it('should reject invalid params of a scoped constraint when the builder is created', () => {
      const scoped = createConstraint({
        parse: () => undefined,
        verify: () => {
          throw new Error('scoped params rejected');
        },
        toRegExp: () => '',
      });

      expect(() => compile('/users/{id:scoped}', { constraints: { scoped } })).toThrow(
        'scoped params rejected',
      );
    });

    it('should reject an unknown constraint of an optional param when the builder is created', () => {
      expect(() => compile('/users/{id:unknown?}')).toThrow('Unknown constraint type: unknown');
    });

    it('should check each value when params pass verify but fail prepare', () => {
      const toPath = compile('/a/{x:regex([)}');

      expect(() => toPath({ x: 'a' })).toThrow(SyntaxError);
    });
  });

  it('should throw error on wrong route pattern', () => {
    // @ts-expect-error: tests the runtime error for input the types reject
    expect(() => compile('/{:hello}')).toThrow();
  });

  it('should throw error on missing required parameter', () => {
    // @ts-expect-error: tests the runtime error for input the types reject
    expect(() => compile('/{hello}')({})).toThrow('Missing required parameter: hello');
  });

  it('should throw error when required parameter is undefined', () => {
    // @ts-expect-error: tests the runtime error for input the types reject
    expect(() => compile('/{hello}')({ hello: undefined })).toThrow(
      'Missing required parameter: hello',
    );
  });

  it('should throw error when required parameter is null', () => {
    // @ts-expect-error: tests the runtime error for input the types reject
    expect(() => compile('/{hello}')({ hello: null })).toThrow('Missing required parameter: hello');
  });

  it.each([
    { pattern: '/u/{id}/edit', params: { id: '' }, name: 'id' },
    { pattern: '/users/{id}', params: { id: '' }, name: 'id' },
    { pattern: '/users/{id:int}', params: { id: '' }, name: 'id' },
    { pattern: '/users/{id:range(0,10)}', params: { id: '' }, name: 'id' },
    { pattern: '/users/{id}', params: { id: [] }, name: 'id' },
    { pattern: '/users/{id}', params: { id: [''] }, name: 'id' },
    { pattern: '/files/{*path}', params: { path: [] }, name: 'path' },
    { pattern: '/files/{*path}', params: { path: '' }, name: 'path' },
    { pattern: '.tags.{*path}', params: { path: [] }, options: { delimiter: '.' }, name: 'path' },
    { pattern: '/users/{id}', params: { id: '' }, options: { prune: false }, name: 'id' },
    { pattern: '/files/{*path}', params: { path: [] }, options: { prune: false }, name: 'path' },
  ] satisfies {
    pattern: string;
    params: Record<string, TypeOrArray<string>>;
    options?: CompileOptions;
    name: string;
  }[])(
    'should throw error when required parameter of $pattern is empty ($params)',
    ({ pattern, params, options, name }) => {
      expect(() => compile(pattern, options)(params)).toThrow(
        `[Compile] Missing required parameter: ${name}`,
      );
    },
  );

  it.each([
    { pattern: '/products/{id}', params: { id: 0 }, expects: '/products/0' },
    { pattern: '/products/{id:int}', params: { id: 0 }, expects: '/products/0' },
    { pattern: '/products/{id}', params: { id: '0' }, expects: '/products/0' },
    { pattern: '/products/{id}', params: { id: ' ' }, expects: '/products/ ' },
    { pattern: '/feature/{enabled}', params: { enabled: false }, expects: '/feature/false' },
    { pattern: '/files/{*path}', params: { path: [0] }, expects: '/files/0' },
    { pattern: '/files/{*path}', params: { path: [false] }, expects: '/files/false' },
  ] satisfies {
    pattern: string;
    params: Record<string, TypeOrArray<string | number | boolean>>;
    expects: string;
  }[])(
    'should keep falsy but non-empty value of $pattern ($params)',
    ({ pattern, params, expects }) => {
      expect(compile(pattern)(params)).toEqual(expects);
    },
  );

  it('should throw error wrong data type non wildcard parameter', () => {
    // @ts-expect-error: wrong type usage for test assertion purpose
    expect(() => compile('/{name}')({ name: Symbol('foo') })).toThrow(
      "Parameter 'name' value must be a string, number or boolean, instead received: 'Symbol(foo)' (symbol).",
    );
  });

  it('should throw error wrong constraint satisfaction', () => {
    // @ts-expect-error: tests the runtime error for input the types reject
    expect(() => compile('/{page:list(home|dashboard)}')({ page: 'settings' })).toThrow(
      'Parameter "page" must be one of: home, dashboard',
    );
  });

  it.each([
    {
      pattern: '/hello/{name}',
      params: { name: 'world' },
      expects: '/hello/world',
    },
    {
      pattern: '/hello/{file}',
      params: { file: 'foo.txt' },
      expects: '/hello/foo.txt',
    },
    {
      pattern: '/hello/{file}.{ext}',
      params: { file: 'foo', ext: 'txt' },
      expects: '/hello/foo.txt',
    },
    {
      pattern: '/page/history/{page:range(1,100)?}',
      params: { page: 50 },
      expects: '/page/history/50',
    },
    {
      pattern: '/page/settings/{number:range(1,100)?}',
      params: {},
      expects: '/page/settings',
    },
    {
      pattern: '/search/{*wildcard}',
      params: { wildcard: ['anything', 'goes', 'here'] },
      expects: '/search/anything/goes/here',
    },
    {
      pattern: '/never/{secret}',
      params: { secret: ['gonna', 'give', 'you', 'up'] },
      expects: '/never/gonna/give/you/up',
    },
    {
      pattern: '/files/{*path}',
      params: { path: 'folder/subfolder/file.txt' },
      expects: '/files/folder/subfolder/file.txt',
    },
    {
      pattern: '/tags/{*path}',
      params: { path: ['frontend', 'typescript', 'routing'] },
      options: { delimiter: '.' },
      expects: '/tags/frontend.typescript.routing',
    },
    {
      pattern: '.tags.{*path}',
      params: { path: ['frontend', 'typescript', 'routing'] },
      options: { delimiter: '.' },
      expects: '.tags.frontend.typescript.routing',
    },
    {
      pattern: '.page.settings.{number:range(1,100)?}',
      params: {},
      options: { delimiter: '.' },
      expects: '.page.settings',
    },
    {
      pattern: '/feature/{enabled}',
      params: { enabled: true },
      expects: '/feature/true',
    },
    {
      pattern: '/feature/{enabled}',
      params: { enabled: false },
      expects: '/feature/false',
    },
    {
      pattern: '/products/{id}',
      params: { id: 123 },
      expects: '/products/123',
    },
  ] satisfies {
    pattern: string;
    params: Record<string, TypeOrArray<string | number | boolean> | undefined | null>;
    options?: CompileOptions;
    expects: string;
  }[])(
    'should compile route pattern $pattern accordingly',
    ({ pattern, params, options, expects }) => {
      expect(compile(pattern, options)(params)).toEqual(expects);
    },
  );

  it.each([
    {
      pattern: 'c://hello/{name}',
      params: { name: 'world' },
      expects: 'c://hello/world',
    },
  ])('should compile file path pattern $pattern accordingly', ({ pattern, params, expects }) => {
    expect(compile(pattern, { prune: 'trailing' })(params)).toEqual(expects);
  });

  it('should skip optional parameter when value is undefined', () => {
    expect(compile('/articles/{slug?}')({ slug: undefined })).toEqual('/articles');
  });

  it('should skip optional parameter when value is null', () => {
    expect(compile('/articles/{slug?}')({ slug: null })).toEqual('/articles');
  });

  it.each([
    { pattern: '/articles/{slug?}', params: { slug: '' }, expects: '/articles' },
    { pattern: '/articles/{slug?}', params: { slug: [] }, expects: '/articles' },
    { pattern: '/articles/{slug?}/edit', params: { slug: '' }, expects: '/articles/edit' },
    { pattern: '/files/{*path?}', params: { path: [] }, expects: '/files' },
    { pattern: '/page/{number:int?}', params: { number: '' }, expects: '/page' },
    {
      pattern: '/articles/{slug?}/edit',
      params: { slug: '' },
      options: { prune: false },
      expects: '/articles//edit',
    },
  ] satisfies {
    pattern: string;
    params: Record<string, TypeOrArray<string>>;
    options?: CompileOptions;
    expects: string;
  }[])(
    'should keep compiling optional parameter of $pattern when value is empty ($params)',
    ({ pattern, params, options, expects }) => {
      expect(compile(pattern, options)(params)).toEqual(expects);
    },
  );

  it.each(['decimal', 'int', 'uuid', 'hex', 'regex(\\d+)', 'minlength(3)', 'list(a|b)'])(
    'should leave out an empty optional parameter without checking its %s constraint',
    (constraint) => {
      expect(compile(`/page/{value:${constraint}?}`)({ value: '' })).toBe('/page');
      expect(compile(`/page/{value:${constraint}?}/edit`)({ value: '' })).toBe('/page/edit');
    },
  );

  it.each(['/a/{x?}', '/a/{x:uuid?}'])(
    'should still pass an empty optional value of %s to the encoder',
    (route) => {
      expect(compile(route, { encode: (value) => `*${value}*` })({ x: '' })).toBe('/a/**');
    },
  );

  it.each([
    ['/a/{h:int}/b', 'Parameter "h" must be a number'],
    ['/a/{h:min(0)}/b', 'Parameter "h" must be a number'],
    ['/a/{h:decimal}/b', 'Parameter "h" must be a decimal number'],
    ['/a/{h:hex}/b', 'Parameter "h" must be a string of hexadecimal digits'],
    ['/a/{h:hex?}/b', 'Parameter "h" must be a string of hexadecimal digits'],
  ])('should not let an empty String object drop the param of %s', (route, message) => {
    expect(() => compile(route)({ h: new String('') as unknown as string })).toThrow(message);
  });

  it('should join wildcard array values with default delimiter', () => {
    expect(
      compile('/docs/{*path}')({
        path: ['guides', 'routing', 'compile'],
      }),
    ).toEqual('/docs/guides/routing/compile');
  });

  it('should join wildcard array values with custom delimiter', () => {
    expect(
      compile('docs.{*path}', { delimiter: '.' })({
        path: ['guides', 'routing', 'compile'],
      }),
    ).toEqual('docs.guides.routing.compile');
  });

  it('should validate constraints after resolving parameter value', () => {
    expect(
      compile('/articles/{slug:regex([a-z0-9-]+)}')({
        slug: 'hello-world',
      }),
    ).toEqual('/articles/hello-world');
  });

  it('should skip empty literal segment value', async () => {
    vi.doMock('./tokenize', () => ({
      default: vi.fn(() => [
        {
          type: 'literal',
          value: '',
        },
        {
          type: 'literal',
          value: '/articles',
        },
      ]),
    }));

    const { default: mockedCompile } = await import('./compile');

    expect(mockedCompile('/ignored')()).toEqual('/articles');
  });

  describe('options given as undefined', () => {
    it('should keep the defaults', () => {
      const options = { delimiter: undefined, prune: undefined, encode: undefined };

      expect(compile('/a/{x?}/', options)()).toBe('/a');
      expect(compile('/a/{x}', options)({ x: 'b c' })).toBe('/a/b c');
      expect(compile('/a/{*x}', options)({ x: ['b', 'c'] })).toBe('/a/b/c');
    });
  });

  describe('options.prune', () => {
    it('should prune all duplicated and trailing delimiters', () => {
      expect(compile('/{lang?}/foo/{section?}/', { prune: 'all' })()).toEqual('/foo');
    });

    it('should prune only duplicated delimiters', () => {
      expect(compile('/{lang?}/foo/{section?}/', { prune: 'duplication' })()).toEqual('/foo/');
    });

    it('should prune only trailing delimiters', () => {
      expect(compile('c://hello/world/', { prune: 'trailing' })()).toEqual('c://hello/world');
    });

    it('should not prune extraneous delimiter', () => {
      expect(compile('/{lang?}/foo/{section?}/', { prune: false })()).toEqual('//foo//');
    });

    it('should prune duplicated custom delimiters', () => {
      expect(
        compile('.{lang?}.foo.{section?}.', { delimiter: '.', prune: 'duplication' })(),
      ).toEqual('.foo.');
    });

    it('should prune trailing custom delimiter', () => {
      expect(compile('.hello.world.', { delimiter: '.', prune: 'trailing' })()).toEqual(
        '.hello.world',
      );
    });

    it('should prune all duplicated and trailing custom delimiters', () => {
      expect(compile('.{lang?}.foo.{section?}.', { delimiter: '.', prune: 'all' })()).toEqual(
        '.foo',
      );
    });

    it('should prune consistently across repeated calls', () => {
      const toRoute = compile('/{lang?}/foo/{section?}/');

      expect(toRoute()).toEqual('/foo');
      expect(toRoute({ lang: 'en' })).toEqual('/en/foo');
      expect(toRoute({ section: 'a' })).toEqual('/foo/a');
      expect(toRoute()).toEqual('/foo');
    });

    it('should prune a path made only of delimiters to an empty string', () => {
      expect(compile('/{lang?}/')()).toBe('');
      expect(compile('/{a?}/{b?}')()).toBe('');
      expect(compile('//')()).toBe('');
      expect(compile('/')()).toBe('/');
      expect(compile('/{lang?}')()).toBe('/');
      expect(compile('/{lang?}/', { prune: 'duplication' })()).toBe('/');
      expect(compile('/{lang?}/', { prune: 'trailing' })()).toBe('/');
      expect(compile('/{lang?}/', { prune: false })()).toBe('//');
    });
  });

  describe('encode option', () => {
    it('should not encode by default', () => {
      expect(compile('/users/{id}')({ id: 'a b/c?d#e' })).toEqual('/users/a b/c?d#e');
      expect(compile('/users/{id}', { encode: false })({ id: 'a b' })).toEqual('/users/a b');
    });

    it('should encode values with encodeURIComponent when encode is true', () => {
      expect(compile('/users/{id}', { encode: true })({ id: 'a b/c?d#e' })).toEqual(
        '/users/a%20b%2Fc%3Fd%23e',
      );
    });

    it('should encode wildcard strings per segment and keep delimiters', () => {
      expect(compile('/files/{*path}', { encode: true })({ path: 'my docs/a?b.txt' })).toEqual(
        '/files/my%20docs/a%3Fb.txt',
      );
    });

    it('should encode wildcard array items individually', () => {
      expect(compile('/files/{*path}', { encode: true })({ path: ['a/b', 'c d'] })).toEqual(
        '/files/a%2Fb/c%20d',
      );
    });

    it('should encode wildcard segments around a custom delimiter', () => {
      expect(
        compile('.tags.{*path}', { delimiter: '.', encode: true })({ path: ['a b', 'c'] }),
      ).toEqual('.tags.a%20b.c');
    });

    it('should accept a custom encoder', () => {
      const encode = vi.fn((value: string) => value.toUpperCase());

      expect(compile('/{a}/{b}/{c}', { encode })({ a: 'x', b: 1, c: true })).toEqual('/X/1/TRUE');
      expect(encode.mock.calls).toEqual([['x'], ['1'], ['true']]);
    });

    it('should validate constraints against the unencoded value', () => {
      expect(compile('/s/{slug:maxlength(3)}', { encode: true })({ slug: 'a b' })).toEqual(
        '/s/a%20b',
      );
    });

    it('should skip omitted optional parameters', () => {
      expect(compile('/search/{term?}', { encode: true })({})).toEqual('/search');
    });

    it('should round-trip with match decode', () => {
      const params = { id: 'a b/c', path: ['x y', 'z?'] };
      const path = compile('/u/{id}/{*path}', { encode: true })(params);

      expect(path).toEqual('/u/a%20b%2Fc/x%20y/z%3F');
      expect(
        match('/u/{id}/{*path}', { decode: true, wildcardFormat: 'array' })(path),
      ).toMatchObject({ match: true, params });
    });
  });

  describe('constraints option', () => {
    const even = createConstraint({
      parse: (paramName, value) => {
        if (Number(value) % 2) {
          throw new Error(`${paramName} must be even`);
        }
      },
      verify: () => undefined,
      toRegExp: () => '\\d+',
    });

    it('should resolve scoped constraints without registering them', () => {
      const toPage = compile('/page/{n:even}', { constraints: { even } });

      expect(toPage({ n: 2 })).toEqual('/page/2');
      expect(() => toPage({ n: 3 })).toThrow('n must be even');
      expect(hasConstraint('even')).toBe(false);
    });

    it('should prefer scoped constraints over registered ones', () => {
      const lenient = createConstraint({
        parse: () => undefined,
        verify: () => undefined,
        toRegExp: () => '',
      });

      expect(compile('/{id:int}', { constraints: { int: lenient } })({ id: 'abc' })).toEqual(
        '/abc',
      );
    });

    it('should fall back to registered constraints', () => {
      // @ts-expect-error: tests the runtime error for input the types reject
      expect(() => compile('/{id:int}', { constraints: { even } })({ id: 'abc' })).toThrow(
        /must be a number/,
      );
    });

    it('should ignore inherited object keys', () => {
      expect(() => compile('/{id:toString}', { constraints: {} })({ id: 'x' })).toThrow(
        'Unknown constraint type: toString',
      );
    });
  });
});
