import compile from './compile';
import match from './match';

const routes = [
  '/p/{v:int}',
  '/p/{v:decimal}',
  '/p/{v:min(1)}',
  '/p/{v:max(5)}',
  '/p/{v:range(-5,5)}',
  '/p/{v:int:range(1,100)}',
  '/p/{v:hex}',
  '/p/{v:hex:length(4)}',
  '/p/{v:length(3)}',
  '/p/{v:minlength(2)}',
  '/p/{v:maxlength(3)}',
  '/p/{v:uuid}',
  '/p/{v:list(a|b|1)}',
];

const values = [
  0,
  -0,
  1,
  -1,
  3,
  42,
  -7,
  2.5,
  -1.5,
  99.99,
  1e20,
  1e21,
  1e-7,
  0.000001,
  Infinity,
  NaN,
  true,
  '0',
  '-0',
  '01',
  '1',
  '-1',
  '3',
  '42',
  '100',
  '101',
  '2.5',
  '-2.5',
  '1.0',
  '1.',
  '.5',
  '1e3',
  '0x10',
  '0b11',
  '+5',
  ' 42',
  '42 ',
  '-',
  'Infinity',
  'NaN',
  'ff',
  'FF',
  'beef',
  'abc',
  'a',
  'b',
  'ab',
  '550e8400-e29b-41d4-a716-446655440000',
  '550E8400-E29B-41D4-A716-446655440000',
];

const tryCall = <T>(call: () => T): T | undefined => {
  try {
    return call();
  } catch {
    return undefined;
  }
};

describe('optional params after text', () => {
  it.each<[string, Record<string, string | number>, string?]>([
    ['/users{id?}', {}],
    ['/users{id?}', { id: '42' }],
    ['/users-{id?}', {}],
    ['/users-{id?}', { id: '1' }],
    ['/file.{ext?}', {}],
    ['/file.{ext?}', { ext: 'js' }],
    ['/a{x?}/b', {}],
    ['/a{x?}/b', { x: '1' }],
    ['/a.{x?}.{y?}', {}],
    ['/a.{x?}.{y?}', { y: 'c' }],
    ['/files-{*rest?}', { rest: 'a/b' }],
    ['/users{id:int?}', {}],
    ['/users{id:int?}', { id: 7 }],
    ['/users/{id?}', {}],
    ['a::{x}', { x: 'b:c' }, '::'],
    ['a::{x}::{y?}', { x: 'b' }, '::'],
    ['a::{x}::{y?}', { x: 'b', y: 'c' }, '::'],
    ['a::{x?}', {}, '::'],
    ['/users{id?}', {}, ''],
  ])('should match what compile() builds for %s with %o', (route, params, delimiter = '/') => {
    const build = compile<string>(route, { delimiter });
    const path = build(params);
    const result = match(route, { delimiter })(path);

    expect(result.match, path).toBe(true);
    expect(build(result.params as Record<string, string>)).toBe(path);
  });
});

describe('built-in constraints', () => {
  describe.each(routes)('%s', (route) => {
    const build = compile<string>(route);
    const loose = match(route);
    const strict = match(route, { strict: true });

    it('should match every path compile() builds, with the text it wrote', () => {
      for (const value of values) {
        const path = tryCall(() => build({ v: value }));

        if (path === undefined) {
          continue;
        }

        const expected = { match: true, path, params: { v: path.slice(3) } };

        expect(loose(path), `${route} / ${String(value)}`).toEqual(expected);
        expect(strict(path), `strict ${route} / ${String(value)}`).toEqual(expected);
      }
    });

    it('should give the same answer with and without strict mode', () => {
      for (const path of [
        ...values.map((value) => `/p/${String(value)}`),
        '/p/ab/cd',
        '/p/12/34',
      ]) {
        expect(tryCall(() => strict(path))?.match ?? false, `${route} / ${path}`).toBe(
          loose(path).match,
        );
      }
    });

    it('should build the path for every value it matches', () => {
      for (const value of values) {
        const result = loose(`/p/${String(value)}`);

        if (result.match) {
          expect(build(result.params as { v: string }), `${route} / ${String(value)}`).toBe(
            result.path,
          );
        }
      }
    });
  });
});
