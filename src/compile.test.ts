import compile, { type CompileOptions } from './compile';
import type { TypeOrArray } from './contracts';

describe('compile()', () => {
  afterEach(() => {
    vi.doUnmock('./tokenize');
    vi.resetModules();
  });

  it('should throw error on wrong route pattern', () => {
    expect(() => compile('/{:hello}')).toThrow();
  });

  it('should throw error on missing required parameter', () => {
    expect(() => compile('/{hello}')({})).toThrow('Missing required parameter: hello');
  });

  it('should throw error when required parameter is undefined', () => {
    expect(() => compile('/{hello}')({ hello: undefined })).toThrow(
      'Missing required parameter: hello',
    );
  });

  it('should throw error when required parameter is null', () => {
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

  it('should keep validating constraints of an empty optional parameter', () => {
    expect(() => compile('/page/{number:decimal?}')({ number: '' })).toThrow(
      'Parameter "number" must be a decimal number',
    );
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
  });
});
