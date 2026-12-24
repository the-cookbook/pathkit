import match from './match';
import int from './constraints/int';
import { PathKitError } from './errors';
import {
  createConstraint,
  hasConstraint,
  registerConstraint,
  resetConstraints,
  unregisterConstraint,
} from './constraints/registry';

type MatchOptions = NonNullable<Parameters<typeof match>[1]>;

const duplicateNames = (() => {
  try {
    RegExp('(?<a>x)|(?<a>y)');

    return true;
  } catch {
    return false;
  }
})();

type ExpectedParams = Record<string, string | string[] | undefined>;

type ExpectedMatch =
  | {
      match: true;
      path: string;
      params: ExpectedParams;
    }
  | {
      match: false;
      params: null;
    };

const expectRouteMatch = (
  pattern: string,
  path: string,
  expected: ExpectedMatch,
  options?: MatchOptions,
): void => {
  expect(match(pattern, options)(path)).toEqual(expected);
};

const expectSuccess = (
  pattern: string,
  path: string,
  params: ExpectedParams,
  options?: MatchOptions,
  matchedPath = path,
): void => {
  expectRouteMatch(
    pattern,
    path,
    {
      match: true,
      path: matchedPath,
      params,
    },
    options,
  );
};

const expectFailure = (pattern: string, path: string, options?: MatchOptions): void => {
  expectRouteMatch(
    pattern,
    path,
    {
      match: false,
      params: null,
    },
    options,
  );
};

describe('match', () => {
  afterEach(() => {
    resetConstraints();
    vi.resetModules();
  });

  it('should throw error on wrong route pattern', () => {
    // @ts-expect-error: tests the runtime error for input the types reject
    expect(() => match('/{:hello}')).toThrow();
  });

  it('should return null when route pattern differs from href path', () => {
    expectFailure('/hello', '/hello/world');
  });

  describe('literal matching', () => {
    it('should match exact literal routes', () => {
      expectSuccess('/hello', '/hello', {});
      expectSuccess('/', '/', {});
    });

    it('should not match extra path segments when end is true by default', () => {
      expectFailure('/hello', '/hello/world');
    });

    it('should not match extra path segments when end is explicitly true', () => {
      expectFailure('/hello', '/hello/world', {
        end: true,
      });
    });

    it('should read path-to-regexp params as literal text', () => {
      expectSuccess('/users/:id', '/users/:id', {});
      expectFailure('/users/:id', '/users/42');
      expectSuccess('/files/*path', '/files/*path', {});
      expectFailure('/files/*path', '/files/a/b');
    });
  });

  describe('several params in one segment', () => {
    it.each([
      ['/{a}-{b}', '/x-y-z', { a: 'x-y', b: 'z' }],
      ['/{a}-{b}-{c}', '/w-x-y-z', { a: 'w-x', b: 'y', c: 'z' }],
      ['/{a}-{b}-{c}.{d}', '/x-y-z-w.v', { a: 'x-y', b: 'z', c: 'w', d: 'v' }],
      ['/{slug}-{id}', '/my-cool-post-42', { slug: 'my-cool-post', id: '42' }],
      ['/{a}{b}', '/xyz', { a: 'xy', b: 'z' }],
      ['/{a}{b}-{c}', '/xy-z', { a: 'x', b: 'y', c: 'z' }],
      ['/{a}-{b?}', '/x-y-', { a: 'x-y' }],
      ['/{a}-{b?}', '/x-y-z', { a: 'x-y', b: 'z' }],
      ['/{a}-{b?}-{c}', '/x--y', { a: 'x', c: 'y' }],
      ['/v{a?}-{b}', '/v-y', { b: 'y' }],
      ['/v{a}-{b}', '/vv-v-v', { a: 'v-v', b: 'v' }],
      ['/{a}-{b}.json', '/x-y-z.json', { a: 'x-y', b: 'z' }],
      ['/{a}-{b}.json', '/X-Y.JSON', { a: 'X', b: 'Y' }],
      ['/{a}-{b}.json', '/x-y.json.json', { a: 'x', b: 'y.json' }],
      ['/{a}-{b}.x/y', '/p-q-r.x/y', { a: 'p-q', b: 'r' }],
      ['/{a}-{b}/{c?}', '/x-y-z', { a: 'x-y', b: 'z' }],
      ['/{a}-{b}/{c?}', '/x-y/z', { a: 'x', b: 'y', c: 'z' }],
      ['{a}-{b}', 'x-y-z', { a: 'x-y', b: 'z' }],
      ['/{a}--{b}', '/x---y', { a: 'x-', b: 'y' }],
      ['/{a}-x{b}', '/p-xq-xr', { a: 'p-xq', b: 'r' }],
      ['/{a?}-{b}', '/x-y-z', { a: 'x-y', b: 'z' }],
      ['/{a}-{b}/{c:regex([0-9]+)}', '/x-y-z/12', { a: 'x-y', b: 'z', c: '12' }],
      ['/{a:minlength(2)}-{b}', '/x-yy-z', { a: 'x-yy', b: 'z' }],
      ['/{a}{b}', '/x\ny', { a: 'x\n', b: 'y' }],
      ['/{*a}.{ext}', '/x/y.tar.gz', { a: 'x/y.tar', ext: 'gz' }],
      ['/{*a}-{b}-{c}', '/p/q-r-s-t', { a: 'p/q-r', b: 's', c: 't' }],
      ['/{*a}{b}', '/xyz', { a: 'xy', b: 'z' }],
      ['/{*a}{b}', '/xy\nz', { a: 'xy', b: '\nz' }],
      ['/{*a}-{b}', '/x-\n-y', { a: 'x', b: '\n-y' }],
      ['/{a}.{b}', '/x..', { a: 'x', b: '.' }],
      ['/{a}.{b}', '/x.y.', { a: 'x', b: 'y.' }],
      ['/{*a}.{b}', '/x.y\nz', { a: 'x', b: 'y\nz' }],
      ['/{*a}.{b}', '/x.y.\nz', { a: 'x.y', b: '\nz' }],
      ['/{a}--{b}', '/x---', { a: 'x', b: '-' }],
      ['/{a}--{b}', '/x--y--', { a: 'x', b: 'y--' }],
      ['/{a}-x{b}', '/p-x-x', { a: 'p', b: '-x' }],
      ['/{name}.min.{ext}', '/a.min..js', { name: 'a', ext: '.js' }],
      ['/{name}.min.{ext}', '/a.min.js.min.', { name: 'a', ext: 'js.min.' }],
      ['/{*path}.min.{ext}', '/js/x.min.\n.min.y', { path: 'js/x', ext: '\n.min.y' }],
      ['/{*a}--{b}', '/x--y\n--z', { a: 'x', b: 'y\n--z' }],
      ['{a?}-{b}', '-x-y', { a: '-x', b: 'y' }],
      ['/{a?}-{b}', '-x-y', { b: 'x-y' }],
      ['/{a?}-{b?}-{c}', '/x-y-z-w', { a: 'x-y', b: 'z', c: 'w' }],
      ['/{a?}-{b?}-{c}', '--y-z', { b: '-y', c: 'z' }],
      ['/{a?}-{b?}-{c}', '/x--z', { a: 'x', c: 'z' }],
      ['/{*a?}-{b}', '/x/y-z', { a: 'x/y', b: 'z' }],
      ['/{*a?}-{b}', '-y-z', { b: 'y-z' }],
      ['/x/{a?}.{b}', '/x.b.c', { b: 'b.c' }],
      ['/x/{a?}.{b}', '/x/a.b.c', { a: 'a.b', b: 'c' }],
      ['/{a?}--{b}', '--y--z', { b: 'y--z' }],
      ['/{a?}--{b}', '/x---y', { a: 'x-', b: 'y' }],
      ['/{a?}{b}', 'xy', { b: 'xy' }],
      ['/{a?}{b}', '/xy', { a: 'x', b: 'y' }],
      ['/{a:int?}-{b}', '/12-x-y', { a: '12', b: 'x-y' }],
      ['/{a?}-{b}/{c:regex((x|y))}', '/p-q-r/x', { a: 'p-q', b: 'r', c: 'x' }],
      ['/{a?}-{b}/{c:regex((x|y))}', '-q-r/y', { b: 'q-r', c: 'y' }],
      [
        '/{a?}-{b}/{id:uuid}',
        '/p-q-r/123e4567-e89b-12d3-a456-426614174000',
        { a: 'p-q', b: 'r', id: '123e4567-e89b-12d3-a456-426614174000' },
      ],
      [
        '/{a?}-{b}/{id:uuid}',
        '-q-r/123e4567-e89b-12d3-a456-426614174000',
        { b: 'q-r', id: '123e4567-e89b-12d3-a456-426614174000' },
      ],
      [
        '/{a?}-{b?}-{c}/{id:uuid}',
        '--y-z/123e4567-e89b-12d3-a456-426614174000',
        { b: '-y', c: 'z', id: '123e4567-e89b-12d3-a456-426614174000' },
      ],
      ['/{a?}-{b}/{id:hex}', '/p-q-r/ff', { a: 'p-q', b: 'r', id: 'ff' }],
      ['/{a?}-{b}/{id:hex}', '-q-r/ff', { b: 'q-r', id: 'ff' }],
      ['/{a?}-{b}/{c:regex(\\k<b>)}', '/p-k<b>/k<b>', { a: 'p', b: 'k<b>', c: 'k<b>' }],
      ['/{a?}-{b}/{c:regex(\\k<b>)}', '-k<b>/k<b>', { b: 'k<b>', c: 'k<b>' }],
      ['/{*a}-{*b}', '/x-y-z', { a: 'x-y', b: 'z' }],
      ['/{*a}-{*b}', '/x-y-', { a: 'x-y', b: '' }],
      ['/{a}-{*b}', '/x-y-z/w', { a: 'x-y', b: 'z/w' }],
      ['/{a}-{*b}', '/x-y/z-w', { a: 'x', b: 'y/z-w' }],
      ['/{a}-{*b}', '/x-', { a: 'x', b: '' }],
      ['/{a}:-{*b}--{*c}', '/x:-:--y', { a: 'x', b: ':', c: 'y' }],
      ['/{a}xX{*b}', '/pxxqXXr', { a: 'pxxq', b: 'r' }],
      ['/{a}xX{*b}', '/pxXq/xxr', { a: 'p', b: 'q/xxr' }],
      ['/{a}{*b}', '/xy/z', { a: 'xy', b: '/z' }],
      ['/{*a}{*b}', '/x/y', { a: 'x/y', b: '' }],
      ['/{*a}/{*b}', '/x/y/z', { a: 'x/y', b: 'z' }],
      ['/{*a}/x/{*b}', '/p/x/q/x/r', { a: 'p/x/q', b: 'r' }],
      ['/{*a}/{*b?}', '/x/y', { a: 'x/y' }],
      ['/{a}-{*b?}', '/x-y-z/w', { a: 'x-y', b: 'z/w' }],
      ['/{a}-{*b}-{c}', '/w-x-y/z-v', { a: 'w-x', b: 'y/z', c: 'v' }],
      ['/{a}/{b?}-{c}', '/x-y-z', { a: 'x-y', c: 'z' }],
      ['/{a}/{b?}-{c}', '/x/y-z-w', { a: 'x', b: 'y-z', c: 'w' }],
      ['/{a}/{b?}/{c?}-{d}', '/x-y-z', { a: 'x-y', d: 'z' }],
      ['/{a}/{b?}/{c?}-{d}', '/x/y-z-w', { a: 'x', b: 'y-z', d: 'w' }],
      ['/{a}x/{b?}-{c}', '/px-q-r', { a: 'p', c: 'q-r' }],
      ['/{a}x/{b?}-{c}', '/px/q-r-s', { a: 'p', b: 'q-r', c: 's' }],
      ['/{a}/{b:int?}-{c}', '/p/1-q-r', { a: 'p', b: '1', c: 'q-r' }],
      ['/{a}/{b:int?}-{c}', '/p-1-q', { a: 'p-1', c: 'q' }],
      ['/{a}/{*b?}-{c}', '/p/q/r-s-t', { a: 'p', b: 'q/r-s', c: 't' }],
      ['/{a}/{*b?}-{c}', '/p-q-r', { a: 'p-q', c: 'r' }],
      ['/{a}/{b?}-{*c}', '/p-q-r/s', { a: 'p-q', c: 'r/s' }],
      ['/{a}/{b?}-{*c}', '/p/q-r-s', { a: 'p', b: 'q-r', c: 's' }],
      ['/{a}/{*b?}/{c?}-{d}', '/aa/-\n-a', { a: 'aa', b: '', d: '\n-a' }],
      ['/{a}/{b:int?}/{c?}-{d}', '/aa/1--a', { a: 'aa', b: '1', d: '-a' }],
      ['/{a}x/{b?}/{c?}-{d}', '/1x/b-c-d', { a: '1', b: 'b-c', d: 'd' }],
      ['/{a}x/{b?}/{c?}-{d}', '/1x-y-z', { a: '1', d: 'y-z' }],
      ['/{a}x/{b?}/{c?}-{d}', '/1x/b/c-d-e', { a: '1', b: 'b', c: 'c-d', d: 'e' }],
      ['/{a}x/{b?}/{c?}-{d}', '/ax-x/x-x', { a: 'ax-', b: 'x', d: 'x' }],
      ['/{a}/{b:int?}/{c?}-{d}', '/a/1-x-y', { a: 'a', b: '1', d: 'x-y' }],
      ['/{a}/{b:int?}/{c?}-{d}', '/a-1/2-3', { a: 'a-1', b: '2', d: '3' }],
      ['/{a}/{b:int?}/{c?}-{d}', '/a/1/c-d-e', { a: 'a', b: '1', c: 'c-d', d: 'e' }],
      ['/{*a}/{b?}/{c?}-{d}', '/a/b-c-d', { a: 'a/b-c', d: 'd' }],
      ['/{*a}/{b?}/{c?}-{d}', '/a-b/c-d', { a: 'a-b/c', d: 'd' }],
      ['/{a}/{*b?}/{c?}-{d}', '/a/b-c/d-e', { a: 'a', b: 'b-c/d', d: 'e' }],
      ['/{a}/{*b?}/{c?}-{d}', '/a-b-c', { a: 'a-b', d: 'c' }],
      ['/{a}/{b?}x/{c?}/{d?}-{e}', '/a/bx-c-d', { a: 'a', b: 'b', e: 'c-d' }],
      ['/{a}/{b?}x/{c?}/{d?}-{e}', '/ax/c/d-e-f', { a: 'a', c: 'c', d: 'd-e', e: 'f' }],
      ['/{a}/{b?}/{c:int?}/{d?}-{e}', '/a/b/1-x-y', { a: 'a', b: 'b', c: '1', e: 'x-y' }],
      ['/{a?}/{b?}Ab{c}', '/aAbcAbd', { a: 'aAbc', c: 'd' }],
      ['/{a?}/{b?}Ab{c}', '/a/bAbcAbd', { a: 'a', b: 'bAbc', c: 'd' }],
      ['/{a?}/{b?}Ab{c}', '/AbcAbd', { a: 'Abc', c: 'd' }],
      ['/{a}x/{b?}/{c?}-{d}/{é}', '/1x-y-z/q', { a: '1', d: 'y-z', é: 'q' }],
      ['/{*a}-/{*b?}', '/x-/y/z', { a: 'x', b: 'y/z' }],
    ])('should split %s on %s as before', (pattern, path, params) => {
      expectSuccess(pattern, path, params);
    });

    it('should still reject a constraint group named after a param', () => {
      expect(() => match('/{a?}-{b}/{c:regex((?<b>x))}')).toThrow('Duplicate capture group name');
    });

    it.each([
      ['/{a}-{b}/{c:regex((?<b>x))}', '/^/(?<a>[^/]+)-(?<b>[^/]+)/(?<c>(?<b>x))/?$/i'],
      ['/{a}-{*b}/{c:regex((?<a>x))}', '/^/(?<a>[^/]+)-(?<b>.*)/(?<c>(?<a>x))/?$/i'],
    ])('should report the regex %s had before when it fails to compile', (pattern, source) => {
      expect(() => match(pattern)).toThrow(source);
    });

    it('should keep the split after a constraint pattern that closes its own group', () => {
      const escape = createConstraint({
        parse: () => undefined,
        verify: () => undefined,
        toRegExp: () => 'a)|(?:b',
      });

      expect(
        match('/{a}/{b:escape?}]{c}/{d?}.min.', { constraints: { escape } })('/b../a]-a.min.'),
      ).toStrictEqual({
        match: true,
        path: '/b../a]-a.min.',
        params: { a: 'b..', b: 'a', c: '-a' },
      });
    });

    it('should split as before around a delimiter of several characters', () => {
      expectSuccess(
        '::{a}X{*b}::{z}',
        ':::X1x:::q',
        { a: ':X1', b: ':', z: 'q' },
        { delimiter: '::' },
      );
      expectSuccess('::{a}-{*b}', '::p-q-r::s', { a: 'p-q', b: 'r::s' }, { delimiter: '::' });
    });

    it('should keep a wildcard after a param from crossing a line terminator delimiter', () => {
      expectFailure('/{a}/{*b}', '/x/y\nz', { delimiter: '\n' });
      expectFailure('{a}-{*b}', 'x-y\u2028z', { delimiter: '\u2028' });
      expectFailure('{a}x{*b?}', 'pxq\nr', { delimiter: '\n', trailing: false });
      expectSuccess('{a}{*b}', 'x\n', { a: 'x', b: '' }, { delimiter: '\n' });
      expectSuccess(
        '/{a}-{*b}',
        '/x-y\rz',
        { a: 'x', b: 'y' },
        { delimiter: '\r', end: false },
        '/x-y',
      );
    });

    it('should keep the split after a constraint pattern that opens a class', () => {
      const open = createConstraint({
        parse: () => undefined,
        verify: () => undefined,
        toRegExp: () => '[',
      });

      expect(match('/{c:open}/{a}-{b}', { constraints: { open } })('/a-x-y')).toStrictEqual({
        match: true,
        path: '/a-x-y',
        params: { c: 'a', b: 'x-y' },
      });
    });

    it('should keep the split when a constraint pattern refers back to a param', () => {
      expectSuccess('/{a}-{b}/{c:regex(\\k<a>)}', '/k<a>-y-z/k<a>', {
        a: 'k<a>',
        b: 'y-z',
        c: 'k<a>',
      });
      expectSuccess('/{a}-{b}/{c:regex(\\1)}', '/\u0001-y-z/\u0001', {
        a: '\u0001',
        b: 'y-z',
        c: '\u0001',
      });
      expectSuccess('/{a?}-{b}/{c:regex(\\k<a>)}', '/k<a>-y-z/k<a>', {
        a: 'k<a>',
        b: 'y-z',
        c: 'k<a>',
      });
    });

    it('should keep the split inside a lookbehind that a constraint pattern opens', () => {
      const behind = createConstraint({
        parse: () => undefined,
        verify: () => undefined,
        toRegExp: () => '.*)(?<=(?:',
      });
      const close = createConstraint({
        parse: () => undefined,
        verify: () => undefined,
        toRegExp: () => ')',
      });

      expect(
        match('/{c:behind}{a}-{b}{d:close}', { constraints: { behind, close } })('/k-l-m'),
      ).toStrictEqual({
        match: true,
        path: '/k-l-m',
        params: { c: 'k-l-m', a: 'k', b: 'l-m', d: '' },
      });
    });

    it('should keep the group numbers that constraint patterns refer to', () => {
      expectSuccess('/{a?}-{b}/{c:regex(\\2)}', '-\u0002/\u0002', { b: '\u0002', c: '\u0002' });
      expectSuccess('/{a?}-{b}/{c:regex(\\2)}', '/p-\u0002/\u0002', {
        a: 'p',
        b: '\u0002',
        c: '\u0002',
      });
      expectSuccess('/{a?}-{b}/{c:regex(\\4)}', '/p-q/\u0004', { a: 'p', b: 'q', c: '\u0004' });
      expectSuccess('/{a?}-{b}/{c:regex(\\4)}', '-q/\u0004', { b: 'q', c: '\u0004' });
      expectSuccess('/{a?}-{b}/{c}/{d}/{e}/{f}/{g}/{h}/{i:regex(\\10)}', '-q/c/d/e/f/g/h/\b', {
        b: 'q',
        c: 'c',
        d: 'd',
        e: 'e',
        f: 'f',
        g: 'g',
        h: 'h',
        i: '\b',
      });
    });

    it('should split as before with other delimiters', () => {
      expectSuccess('::{a}-{b}', '::p-q-r', { a: 'p-q', b: 'r' }, { delimiter: '::' });
      expectSuccess('::{a}:{b}', '::p::q', { a: 'p', b: ':q' }, { delimiter: '::' });
      expectSuccess('x{a}-{b}', 'xp-q-r', { a: 'p-q', b: 'r' }, { delimiter: 'x' });
      expectSuccess('::{a?}-{b}', '::x-y-z', { a: 'x-y', b: 'z' }, { delimiter: '::' });
      expectSuccess('::{a?}-{b}', '-y-z', { b: 'y-z' }, { delimiter: '::' });
      expectFailure('::{a}-{b}', '::p-q::r', { delimiter: '::' });
      expectFailure('x{a}-{b}', 'xp-Xq', { delimiter: 'x' });
    });

    it.each([
      ['/{a}-{b}-{c}', '/a-b'],
      ['/{a}-{b}-{c}', '/a--'],
      ['/{a?}-{b}', '/-y'],
      ['/{a:minlength(2)}-{b}', '/x-y'],
      ['/{*a}.{ext}', '/x/y.'],
      ['/{a}.min.{b}', '/x.min.'],
      ['/{*a}-{*b}', '/x-y\n-z'],
      ['/{*a}/{*b}', '/x/y\n/z'],
      ['/{a}-\n{*b}', '/x-\nabx\n-'],
    ])('should not match %s on %s', (pattern, path) => {
      expectFailure(pattern, path);
    });

    it('should apply the options as before', () => {
      expectSuccess('/{a}-{b}', '/x-y/', { a: 'x', b: 'y' });
      expectFailure('/{a}-{b}', '/x-y/', { trailing: false });
      expectSuccess('/{a}-{b}', '/x-y/z', { a: 'x', b: 'y' }, { end: false }, '/x-y');
      expectFailure('/{a}-{b}.json', '/x-y.JSON', { sensitive: true });
      expectSuccess(
        'events.{a}-{b}.{c}',
        'events.x-y-z.w',
        { a: 'x-y', b: 'z', c: 'w' },
        { delimiter: '.' },
      );
      expectSuccess('/{a}-{b}', '/x%20y-z', { a: 'x y', b: 'z' }, { decode: true });
      expectSuccess('/{a:int}-{b:int}', '/1-2', { a: '1', b: '2' }, { strict: true });
      expectSuccess('/{a?}-{b:int}', '/x-1', { a: 'x', b: '1' }, { strict: true });
      expectSuccess('/{a?}-{b:int}', '-1', { b: '1' }, { strict: true });
      expectSuccess('/{a?}-{b}', '/x%20-y', { a: 'x ', b: 'y' }, { decode: true });
      expectSuccess('/{a?}-{b}', '-x%20y', { b: 'x y' }, { decode: true });
      expectSuccess('/{a?}-{b}', '-X-Y', { b: 'X-Y' }, { sensitive: true });
      expectSuccess('/{a?}-{b}', '/x-y/z', { a: 'x', b: 'y' }, { end: false }, '/x-y');
    });

    it('should match a prefix that ends with the delimiter after a run of optional params', () => {
      const route = '/{*a}x/{*b?}/{*c?}/';

      expectSuccess(route, '/ax/rest', { a: 'a' }, { end: false }, '/ax/');
      expectSuccess(route, '/ax/b/rest', { a: 'a', b: 'b' }, { end: false }, '/ax/b/');
      expectSuccess(route, '/ax/b/c/rest', { a: 'a', b: 'b/c' }, { end: false }, '/ax/b/c/');
      expectSuccess(
        '-:{*a}-:{b?}-:{*c?}-:',
        '-:aaaba--:.-:-:.min.-:-',
        { a: 'aaaba--:.-:-:.min.' },
        { delimiter: '-:', end: false },
        '-:aaaba--:.-:-:.min.-:',
      );
    });

    it.each([
      ['/{a}-{b}-{c}', `/a${'-a'.repeat(1000)}/a`],
      ['/{a}-{b}-{c}.json', `/${'-'.repeat(2000)}/`],
      ['/v{a}{b}{c}', `/v${'a'.repeat(2000)}/a`],
      ['/{a}-{b?}-{c}/{d?}', `/a${'-a'.repeat(1000)}/a/a`],
      ['/{*a}.{ext}', `/${'.'.repeat(20000)}/a`],
      ['/{*a}-{b}-{c}', `/a${'-a'.repeat(1000)}/a`],
      ['/{*a}-{b}', `/${'-a'.repeat(10000)}\n/x/y`],
      ['/{a}--{b}--{c}', `/a${'--a'.repeat(1000)}/a`],
      ['/{a}.min.{b}.min.{c}', `/a${'.min.a'.repeat(1000)}/a`],
      ['/{a?}-{b}', `/a${'-a'.repeat(8000)}/a`],
      ['/{a?}-{b?}-{c}', `/a${'-a'.repeat(8000)}/a`],
      ['/x/{a?}.{b}', `/x/a${'.a'.repeat(8000)}/a`],
      ['/{*a?}-{b}-{c}', `/a${'-a'.repeat(8000)}\n/a`],
      ['/{a?}--{b}--{c}', `/a${'--a'.repeat(5000)}/a`],
      ['::{a}-{b}-{c}', `::${'-a'.repeat(1000)}::a::a`, { delimiter: '::' }],
      ['/{*a}-{*b}', `/${'a-'.repeat(8000)}a\n`],
      ['/{*a}-x-{*b}', `/${'1-x-'.repeat(6000)}1\n`],
      ['/{a}-{*b}', `/${'a-'.repeat(8000)}a\n`],
      ['/{a}-{*b?}', `/${'a-'.repeat(8000)}a\n`],
      ['/{a}{*b}/x', `/${'a'.repeat(16000)}\n`],
      ['/{*a}{*b}', `/${'a'.repeat(16000)}\n`],
      ['/{*a}/{*b}', `/${'a/'.repeat(8000)}a\n`],
      ['/{*a}/x/{*b}', `/${'x/'.repeat(8000)}x\n`],
      ['/{*a}/{*b?}', `/${'a/'.repeat(8000)}a\n`],
      ['{a}-{*b}', `${'a-'.repeat(8000)}\n!`, { delimiter: '\n' }],
      ['/{a}/{*b}', `/${'a/'.repeat(8000)}\r!`, { delimiter: '\r' }],
      ['/{a}/{b?}-{c}', `/a${'-a'.repeat(8000)}/a/a`],
      ['/{a}/{b?}/{c?}-{d}', `/a${'-a'.repeat(8000)}/a/a`],
      ['/{a}x/{b?}-{c}', `/a${'-x-a'.repeat(6000)}/a/a`],
      ['/{a}/{b:int?}-{c}', `/1${'-x-1'.repeat(4000)}/a`],
      ['/{*a}/{b?}-{c}', `/a${'-a'.repeat(8000)}/a/a`],
      ['/{a}/{b?}-{*c}', `/a${'-a'.repeat(8000)}\n`],
      ['/{a}/{b?}-{c}/{id:uuid}', `/a${'-a'.repeat(8000)}/a/a`],
      ['/{a}x/{b?}/{c?}-{d}', `/1x/${'x-'.repeat(8000)}x/a`],
      ['/{a}/{*b?}/{c?}-{d}', `/${'x-'.repeat(8000)}x-/a`],
      ['/{a}/{b:int?}/{c?}-{d}', `/${'1-'.repeat(8000)}1/a`],
      ['/{*a}/{b?}/{c?}-{d}', `/a/a/${'a-'.repeat(8000)}a/a`],
      ['/{a}/{b?}/{c:int?}/{d?}-{e}', `/a/${'x-'.repeat(8000)}x-/a`],
      ['/{a}/{b?}/{*c?}/{d?}-{e}', `/a/a/a/${'x-'.repeat(8000)}x/a`],
      ['/{a}/{b?}x/{c?}/{d?}-{e}', `/1x/${'x-'.repeat(8000)}x/a`],
      ['/{a}/{*b?}/{c?}/{d?}-{e}', `/1/${'1-'.repeat(8000)}1/a`],
      ['/{a}/{b:int?}/{c?}/{d?}-{e}', `/${'x-'.repeat(8000)}x-/a`],
      ['/{a}-{b}/{c}x/{d?}-{e}/{é}', `/${'a-'.repeat(8000)}a/a`],
    ])(
      'should reject a crafted path for %s in linear time',
      (pattern, path, options?: MatchOptions) => {
        const resolve = match(pattern, options);
        const start = performance.now();

        expect(resolve(path)).toEqual({ match: false, params: null });
        expect(performance.now() - start).toBeLessThan(100);
      },
    );

    describe.runIf(duplicateNames)('with named groups', () => {
      it.each([
        ['/{a?}-{b}/{id:uuid}', `/a${'-a'.repeat(8000)}/a`],
        ['/{a?}-{b?}-{c}/{id:uuid}', `/a${'-a'.repeat(8000)}/a`],
        ['/x/{a?}.{b}/{id:uuid}', `/x/a${'.a'.repeat(8000)}/a`],
        ['/{a?}-{b}/{id:hex}', `/a${'-a'.repeat(8000)}/z`],
        ['/{a?}-{b}/{c:regex((x|y))}', `/a${'-a'.repeat(8000)}/z`],
        ['/{a}/{b:uuid?}-{c}', `/a${'-a'.repeat(8000)}/a`],
        ['/{a}x/{b?}/{c?}-{d}/{id:uuid}', `/1x/${'x-'.repeat(8000)}x/a`],
        ['/{a}/{b:int?}/{c?}-{d}/{id:uuid}', `/${'1-'.repeat(8000)}1/a`],
        ['/{*a}/{b?}/{c?}-{d}/{id:uuid}', `/a/a/${'a-'.repeat(8000)}a/a`],
      ])('should reject a crafted path for %s in linear time', (pattern, path) => {
        const resolve = match(pattern);
        const start = performance.now();

        expect(resolve(path)).toEqual({ match: false, params: null });
        expect(performance.now() - start).toBeLessThan(100);
      });
    });

    it('should build a long run of optional params quickly', () => {
      const names = 'bcdefghijklmnopq'.split('');
      const start = performance.now();
      const resolve = match(`/{a}${names.map((name) => `x/{${name}?}`).join('')}-{z}`);

      expect(resolve(`/a${'x'.repeat(16)}-y`)).toEqual({
        match: true,
        path: `/a${'x'.repeat(16)}-y`,
        params: { a: 'a', z: 'y' },
      });
      expect(performance.now() - start).toBeLessThan(50);
    });

    it('should match a crafted path in linear time', () => {
      const path = `/p-q-r.s${'-'.repeat(2000)}`;
      const start = performance.now();

      expectSuccess('/{a}-{b}-{c}.{d}', path, {
        a: 'p',
        b: 'q',
        c: 'r',
        d: `s${'-'.repeat(2000)}`,
      });
      expect(performance.now() - start).toBeLessThan(100);
    });

    it.each([
      ['/{a}-{b}', /^\/([^/]+)-([^/]+)\/?$/i],
      ['/{a}-{b}-{c}', /^\/([^/]+)-([^/]+)-([^/]+)\/?$/i],
      ['/{a}-{b}-{c}.{d}', /^\/([^/]+)-([^/]+)-([^/]+)\.([^/]+)\/?$/i],
      ['/{a}-{b?}-{c}', /^\/([^/]+)-([^/]+)?-([^/]+)\/?$/i],
      ['/v{a}{b}.json', /^\/v([^/]+)([^/]+)\.json\/?$/i],
      ['/{a}-x{b}/{c?}', /^\/([^/]+)-x([^/]+)(?:\/([^/]+))?\/?$/i],
      ['/{a}xx{b}{c}', /^\/([^/]+)xx([^/]+)([^/]+)\/?$/i],
      ['/{a}.v.{b}', /^\/([^/]+)\.v\.([^/]+)\/?$/i],
      ['/{a}--{b}', /^\/([^/]+)--([^/]+)\/?$/i],
      ['/{*a}-{b}', /^\/(.*)-([^/]+)\/?$/i],
      ['/{*a}.{b}{c}', /^\/(.*)\.([^/]+)([^/]+)\/?$/i],
      ['/{a}.{b}', /^\/([^/]+)\.([^/]+)\/?$/i],
      ['/{*a}--{b}', /^\/(.*)--([^/]+)\/?$/i],
      ['/{*a}.v.{b}', /^\/(.*)\.v\.([^/]+)\/?$/i],
      ['/{a?}-{b}', /^(?:\/([^/]+))?-([^/]+)\/?$/i],
      ['/{a?}-{b?}-{c}', /^(?:\/([^/]+))?-([^/]+)?-([^/]+)\/?$/i],
      ['/{*a?}-{b}', /^(?:\/(.*))?-([^/]+)\/?$/i],
      ['/{*a}-{*b}', /^\/(.*)-(.*)\/?$/i],
      ['/{a}-{*b}', /^\/([^/]+)-(.*)\/?$/i],
      ['/{a}:-{*b}--{*c}', /^\/([^/]+):-(.*)--(.*)\/?$/i],
      ['/{a}{*b}', /^\/([^/]+)(.*)\/?$/i],
      ['/{*a}/{*b}', /^\/(.*)\/(.*)\/?$/i],
      ['/{*a}/{*b?}', /^\/(.*)(?:\/(.*))?\/?$/i],
      ['/{a}/{b?}-{c}', /^\/([^/]+)(?:\/([^/]+))?-([^/]+)\/?$/i],
      ['/{a}x/{b?}-{c}', /^\/([^/]+)x(?:\/([^/]+))?-([^/]+)\/?$/i],
      ['/{a}/{b:int?}-{c}', /^\/([^/]+)(?:\/(-?\d+))?-([^/]+)\/?$/i],
      ['/{a}/{b?}/{c?}-{d}', /^\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?-([^/]+)\/?$/i],
      ['/{a}x/{b?}/{c?}-{d}', /^\/([^/]+)x(?:\/([^/]+))?(?:\/([^/]+))?-([^/]+)\/?$/i],
      ['/{a}/{*b?}/{c?}-{d}', /^\/([^/]+)(?:\/(.*))?(?:\/([^/]+))?-([^/]+)\/?$/i],
      ['/{a}/{b:int?}/{c?}-{d}', /^\/([^/]+)(?:\/(-?\d+))?(?:\/([^/]+))?-([^/]+)\/?$/i],
      ['/{*a}/{b?}/{c?}-{d}', /^\/(.*)(?:\/([^/]+))?(?:\/([^/]+))?-([^/]+)\/?$/i],
      [
        '::{a}:{b}-{c}',
        /^::((?:(?!::)[^])+):((?:(?!::)[^])+)-((?:(?!::)[^])+)(?:::)?$/i,
        { delimiter: '::' },
      ],
    ])(
      'should match %s like the backtracking regex',
      (pattern, reference, options?: MatchOptions) => {
        const names = ['a', 'b', 'c', 'd'];
        const parts = ['/', '-', '.', 'x', 'X', 'v', 'a', '--', '.json', ':', '::', '\n'];
        const resolve = match(pattern, options);
        const start = pattern.slice(0, pattern.indexOf('{'));
        let seed = 7;

        for (let i = 0; i < 3000; i++) {
          let path = start;

          for (let j = (i % 9) + 1; j > 0; j--) {
            seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
            path += parts[(seed >>> 16) % parts.length]!;
          }

          const result = reference.exec(path);
          const params: Record<string, string> = {};

          for (let k = 1; result && k < result.length; k++) {
            if (result[k] !== undefined) {
              params[names[k - 1]!] = result[k]!;
            }
          }

          expect(resolve(path)).toEqual(
            result ? { match: true, path: result[0], params } : { match: false, params: null },
          );
        }
      },
    );
  });

  describe('options given as undefined', () => {
    it('should keep the defaults', () => {
      const options = {
        delimiter: undefined,
        trailing: undefined,
        sensitive: undefined,
        strict: undefined,
        end: undefined,
        wildcardFormat: undefined,
        decode: undefined,
      };

      expectSuccess('/a/{x}', '/A/b%20c/', { x: 'b%20c' }, options);
      expectSuccess('/a/{*x}', '/a/b/c', { x: 'b/c' }, options);
      expectFailure('/a/{x}', '/a/b/c', options);
      expect(match('/a/{x:int}', options)('/a/b')).toEqual({ match: false, params: null });
    });
  });

  describe('optional params after text', () => {
    it.each([
      { route: '/users{id?}', path: '/users', params: {} },
      { route: '/users{id?}', path: '/USERS', params: {} },
      { route: '/users{id?}', path: '/users42', params: { id: '42' } },
      { route: '/users{id?}', path: '/users/', params: {} },
      { route: '/users-{id?}', path: '/users-', params: {} },
      { route: '/users-{id?}', path: '/users-1', params: { id: '1' } },
      { route: '/file.{ext?}', path: '/file.', params: {} },
      { route: '/file.{ext?}', path: '/file.js', params: { ext: 'js' } },
      { route: '/a{x?}/b', path: '/a/b', params: {} },
      { route: '/a{x?}/b', path: '/a1/b', params: { x: '1' } },
      { route: '/a.{x?}.{y?}', path: '/a..', params: {} },
      { route: '/a.{x?}.{y?}', path: '/a.b.', params: { x: 'b' } },
      { route: '/a.{x?}.{y?}', path: '/a.b.c', params: { x: 'b', y: 'c' } },
      { route: '/files-{*rest?}', path: '/files-a/b', params: { rest: 'a/b' } },
      { route: '/users{id:int?}', path: '/users', params: {} },
      { route: '/users{id:int?}', path: '/users7', params: { id: '7' } },
      { route: '/users/{id?}', path: '/users', params: {} },
      { route: '/users/{id?}', path: '/users/', params: {} },
    ])('should match $path with $route', ({ route, path, params }) => {
      expectSuccess(route, path, params);
      expectSuccess(route, path, params, { strict: true });
    });

    it.each([
      { route: '/users{id?}', path: '/user' },
      { route: '/users-{id?}', path: '/users' },
      { route: '/users-{id?}', path: '/users/' },
      { route: '/file.{ext?}', path: '/file' },
      { route: '/a{x?}/b', path: '/b' },
      { route: '/a.{x?}.{y?}', path: '/a' },
      { route: '/a.{x?}.{y?}', path: '/a.b' },
      { route: '/users{id:int?}', path: '/user' },
    ])('should not match $path with $route', ({ route, path }) => {
      expectFailure(route, path);
      expectFailure(route, path, { strict: true });
    });

    it('should keep the text before an absent optional param when matching a prefix', () => {
      expectSuccess('/users{id?}', '/users/42', {}, { end: false }, '/users');
      expectFailure('/users{id?}', '/user/42', { end: false });
    });
  });

  describe('delimiter length', () => {
    it.each([
      { route: 'a::{x}', path: 'a::b', params: { x: 'b' } },
      { route: 'a::{x}', path: 'a::b::', params: { x: 'b' } },
      { route: 'a::{x}', path: 'a::b:c', params: { x: 'b:c' } },
      { route: 'a::{x}::{y?}', path: 'a::b', params: { x: 'b' } },
      { route: 'a::{x}::{y?}', path: 'a::b::c', params: { x: 'b', y: 'c' } },
      { route: 'a::{x?}', path: 'a', params: {} },
      { route: 'a::{x?}', path: 'a::', params: {} },
      { route: 'a::{*x}', path: 'a::b::c', params: { x: 'b::c' } },
    ])(
      'should match $path with $route and a two-character delimiter',
      ({ route, path, params }) => {
        expectSuccess(route, path, params, { delimiter: '::' });
      },
    );

    it.each([
      { route: 'a::{x}', path: 'a:b' },
      { route: 'a::{x}', path: 'a::b::c' },
      { route: 'a::{x?}', path: 'a:' },
    ])('should not match $path with $route and a two-character delimiter', ({ route, path }) => {
      expectFailure(route, path, { delimiter: '::' });
    });

    it('should not accept a trailing two-character delimiter when trailing is false', () => {
      expectFailure('a::{x}', 'a::b::', { delimiter: '::', trailing: false });
    });

    it('should match a route with an empty delimiter as written', () => {
      expectSuccess('/users', '/users', {}, { delimiter: '' });
      expectSuccess('/users', '/USERS', {}, { delimiter: '' });
      expectSuccess('/users{id?}', '/users', {}, { delimiter: '' });
      expectSuccess('/users{id?}', '/users42', { id: '42' }, { delimiter: '' });
      expectFailure('/users', '/user', { delimiter: '' });
      expectFailure('/users', '/Users', { delimiter: '', sensitive: true });
    });
  });

  describe('end option', () => {
    it.each([
      {
        pattern: '/hello',
        path: '/hello',
        matchedPath: '/hello',
        params: {},
      },
      {
        pattern: '/hello',
        path: '/hello/world',
        matchedPath: '/hello',
        params: {},
      },
      {
        pattern: '/hello/',
        path: '/hello/world',
        matchedPath: '/hello/',
        params: {},
      },
      {
        pattern: '/hello/{name}',
        path: '/hello/world/profile',
        matchedPath: '/hello/world',
        params: {
          name: 'world',
        },
      },
    ])(
      'should match route prefix when end is false: $pattern against $path',
      ({ pattern, path, matchedPath, params }) => {
        expectSuccess(pattern, path, params, { end: false, sensitive: true }, matchedPath);
      },
    );

    it.each([
      {
        pattern: '/hello',
        path: '/helloworld',
      },
      {
        pattern: '/hello',
        path: '/hello-world',
      },
      {
        pattern: '/api',
        path: '/apix/users',
      },
    ])(
      'should not match partial literal segment when end is false: $pattern against $path',
      ({ pattern, path }) => {
        expectFailure(pattern, path, {
          end: false,
          sensitive: true,
        });
      },
    );

    it('should respect custom delimiter boundaries when end is false', () => {
      expectSuccess(
        '.hello',
        '.hello.world',
        {},
        {
          delimiter: '.',
          end: false,
          sensitive: true,
        },
        '.hello',
      );

      expectFailure('.hello', '.helloworld', {
        delimiter: '.',
        end: false,
        sensitive: true,
      });
    });
  });

  describe('sensitive option', () => {
    it('should be case-insensitive by default', () => {
      expectSuccess('/heLlo', '/hello', {});
      expectSuccess('/HELLO/{name}', '/hello/world', {
        name: 'world',
      });
    });

    it('should match case-insensitively when sensitive is false', () => {
      expectSuccess('/heLlo', '/hello', {}, { sensitive: false });

      expectSuccess(
        '/HELLO/{name}',
        '/hello/world',
        {
          name: 'world',
        },
        {
          sensitive: false,
        },
      );
    });

    it('should match case-sensitively when sensitive is true', () => {
      expectSuccess('/hello', '/hello', {}, { sensitive: true });

      expectFailure('/heLlo', '/hello', {
        sensitive: true,
      });

      expectFailure('/HELLO/{name}', '/hello/world', {
        sensitive: true,
      });
    });
  });

  describe('constraint values and case', () => {
    it('should check built-in constraint values exactly while literals ignore case', () => {
      expectSuccess('/R/{role:list(admin|member)}', '/r/admin', { role: 'admin' });
      expectFailure('/r/{role:list(admin|member)}', '/r/ADMIN');
      expectFailure('/r/{name:regex([a-z]+)}', '/r/ABC');
      expectFailure('/u/{id:uuid}', '/u/550E8400-E29B-41D4-A716-446655440000');
      expectSuccess('/h/{v:hex}', '/h/aBc', { v: 'aBc' });
    });

    it('should check constraint values exactly with sensitive enabled', () => {
      expectFailure('/r/{role:list(admin|member)}', '/r/ADMIN', { sensitive: true });
      expectSuccess('/h/{v:hex}', '/h/aBc', { v: 'aBc' }, { sensitive: true });
    });

    it('should throw for an uppercase list value in strict mode', () => {
      try {
        match('/r/{role:list(admin|member)}', { strict: true })('/r/ADMIN');
      } catch (error) {
        expect(error).toBeInstanceOf(PathKitError);
        expect(error).toMatchObject({ code: 'constraint-violation', param: 'role' });

        return;
      }

      expect.unreachable('strict match should throw');
    });

    it('should miss a split when a case-blind pattern overruns its exact check', () => {
      expectFailure('/{a:regex([a-z]+)}{b}', '/abCD');
      expectSuccess('/{a:regex([a-z]+)}{b}', '/abCD', { a: 'ab', b: 'CD' }, { sensitive: true });
    });

    it('should let a custom check accept the case its pattern ignores', () => {
      const letters = createConstraint({
        parse: (paramName, value) => {
          if (!/^[a-z]+$/i.test(String(value))) {
            throw new Error(`${paramName} must be letters`);
          }
        },
        verify: () => undefined,
        toRegExp: () => '[a-z]+',
      });

      expect(match('/p/{v:letters}', { constraints: { letters } })('/p/ABC')).toEqual({
        match: true,
        path: '/p/ABC',
        params: { v: 'ABC' },
      });
      expect(
        match('/p/{v:letters}', { constraints: { letters }, sensitive: true })('/p/ABC'),
      ).toEqual({ match: false, params: null });
    });
  });

  describe('strict mode splits', () => {
    it('should split a constrained param like an unconstrained one', () => {
      expectSuccess('/{id:int}-{slug}', '/12-ab-cd', { id: '12', slug: 'ab-cd' });

      try {
        match('/{id:int}-{slug}', { strict: true })('/12-ab-cd');
      } catch (error) {
        expect(error).toBeInstanceOf(PathKitError);
        expect(error).toMatchObject({
          code: 'constraint-violation',
          param: 'id',
          message: `[Constraint] Parameter "id" must be a number, instead got 'string'`,
        });

        return;
      }

      expect.unreachable('strict match should throw');
    });

    it('should keep a param within one segment whatever its pattern', () => {
      expectSuccess('/f/{p:regex(.+)}', '/f/a/b', { p: 'a/b' });
      expectFailure('/f/{p:regex(.+)}', '/f/a/b', { strict: true });
      expectSuccess('/{p:regex(a/b)}', '/a/b', { p: 'a/b' });
      expectFailure('/{p:regex(a/b)}', '/a/b', { strict: true });
    });
  });

  describe('trailing option', () => {
    it('should allow trailing delimiter by default', () => {
      expectSuccess('/hello/{message}', '/hello/world/', {
        message: 'world',
      });
    });

    it('should allow trailing delimiter when trailing is true', () => {
      expectSuccess(
        '/hello/{message}',
        '/hello/world/',
        {
          message: 'world',
        },
        {
          trailing: true,
        },
      );
    });

    it('should reject trailing delimiter when trailing is false', () => {
      expectFailure('/hello/{message}', '/hello/world/', {
        trailing: false,
      });
    });

    it('should not use trailing option to allow extra path segments', () => {
      expectFailure('/hello/{message}', '/hello/world/extra', {
        trailing: true,
      });
    });

    it('should respect custom delimiter when trailing is true', () => {
      expectSuccess(
        '.hello.{message}',
        '.hello.world.',
        {
          message: 'world',
        },
        {
          delimiter: '.',
          trailing: true,
        },
      );
    });

    it('should reject custom trailing delimiter when trailing is false', () => {
      expectFailure('.hello.{message}', '.hello.world.', {
        delimiter: '.',
        trailing: false,
      });
    });
  });

  describe('wildcardFormat option', () => {
    it('should return wildcard params as string by default', () => {
      expectSuccess('/hello/{*path}', '/hello/new/world', {
        path: 'new/world',
      });
    });

    it('should return wildcard params as string when wildcardFormat is string', () => {
      expectSuccess(
        '/hello/{*path}',
        '/hello/foo/bar',
        {
          path: 'foo/bar',
        },
        {
          wildcardFormat: 'string',
        },
      );
    });

    it('should return wildcard params as array when wildcardFormat is array', () => {
      expectSuccess(
        '/hello/{*path}',
        '/hello/foo/bar',
        {
          path: ['foo', 'bar'],
        },
        {
          wildcardFormat: 'array',
        },
      );
    });

    it('should not affect non-wildcard route matching', () => {
      expectFailure('/hello', '/hello/world', {
        end: true,
        wildcardFormat: 'array',
      });
    });

    it('should return undefined for omitted optional wildcard params', () => {
      expectSuccess(
        '/hello/{*path?}',
        '/hello',
        {
          path: undefined,
        },
        {
          wildcardFormat: 'array',
        },
      );
    });

    it('should split wildcard params using custom delimiter', () => {
      expectSuccess(
        '.hello.{*path}',
        '.hello.foo.bar',
        {
          path: ['foo', 'bar'],
        },
        {
          delimiter: '.',
          wildcardFormat: 'array',
        },
      );
    });

    it('should support wildcardFormat array with end false', () => {
      expectSuccess(
        '/hello/{*path}',
        '/hello/foo/bar',
        {
          path: ['foo', 'bar'],
        },
        {
          end: false,
          sensitive: true,
          wildcardFormat: 'array',
        },
      );
    });
  });

  describe('decode option', () => {
    it('should keep params encoded by default', () => {
      const encodedName = encodeURIComponent('John Gonçalves');

      expectSuccess('/hello/{name}', `/hello/${encodedName}`, {
        name: encodedName,
      });
    });

    it('should keep params encoded when decode is false', () => {
      const encodedName = encodeURIComponent('John Gonçalves');

      expectSuccess(
        '/hello/{name}',
        `/hello/${encodedName}`,
        {
          name: encodedName,
        },
        {
          decode: false,
        },
      );
    });

    it('should decode params when decode is true', () => {
      const encodedName = encodeURIComponent('John Gonçalves');

      expectSuccess(
        '/hello/{name}',
        `/hello/${encodedName}`,
        {
          name: 'John Gonçalves',
        },
        {
          decode: true,
        },
      );
    });

    it('should use a custom decoder when decode is a function', () => {
      expectSuccess(
        '/hello/{name}',
        '/hello/John-Doe',
        {
          name: 'John Doe',
        },
        {
          decode: (value) => value.replaceAll('-', ' '),
        },
      );
    });

    it('should throw decode errors even when strict is false', () => {
      expect(() => {
        match('/hello/{name}', {
          decode: true,
          strict: false,
        })('/hello/%E0%A4%A');
      }).toThrow(URIError);
    });

    it('should throw custom decoder errors even when strict is false', () => {
      expect(() => {
        match('/hello/{name}', {
          decode: () => {
            throw new Error('custom decode failure');
          },
          strict: false,
        })('/hello/world');
      }).toThrow('custom decode failure');
    });

    it('should decode wildcard string params when decode is true', () => {
      expectSuccess(
        '/files/{*path}',
        '/files/a%20b/c%20d',
        {
          path: 'a b/c d',
        },
        {
          decode: true,
        },
      );
    });

    it('should decode wildcard array params segment by segment', () => {
      expectSuccess(
        '/files/{*path}',
        '/files/a%2Fb/c%20d',
        {
          path: ['a/b', 'c d'],
        },
        {
          decode: true,
          wildcardFormat: 'array',
        },
      );
    });

    it('should decode wildcard array params segment by segment with a custom delimiter', () => {
      expectSuccess(
        '.files.{*path}',
        '.files.a%2Eb.c%20d',
        {
          path: ['a.b', 'c d'],
        },
        {
          delimiter: '.',
          decode: true,
          wildcardFormat: 'array',
        },
      );
    });

    it('should preserve encoded wildcard array params when decode is false', () => {
      expectSuccess(
        '/files/{*path}',
        '/files/a%2Fb/c%20d',
        {
          path: ['a%2Fb', 'c%20d'],
        },
        {
          decode: false,
          wildcardFormat: 'array',
        },
      );
    });

    it('should validate constraints against decoded values', () => {
      const decodedOnly = createConstraint({
        parse: (param, value) => {
          if (value !== 'foo/bar') {
            throw new Error(`Parameter "${param}" must be decoded`);
          }
        },
        verify: () => undefined,
        toRegExp: () => '[^/]+',
      });

      registerConstraint('decodedOnly', decodedOnly);

      expectSuccess(
        '/files/{path:decodedOnly}',
        '/files/foo%2Fbar',
        {
          path: 'foo/bar',
        },
        {
          decode: true,
        },
      );
    });

    it('should return failed match when decoded constraint value fails and strict is false', () => {
      const decodedOnly = createConstraint({
        parse: (param, value) => {
          if (value !== 'foo/bar') {
            throw new Error(`Parameter "${param}" must be decoded`);
          }
        },
        verify: () => undefined,
        toRegExp: () => '[^/]+',
      });

      registerConstraint('decodedOnly', decodedOnly);

      expectFailure('/files/{path:decodedOnly}', '/files/foo%20bar', {
        decode: true,
        strict: false,
      });
    });

    it('should throw when decoded constraint value fails and strict is true', () => {
      const decodedOnly = createConstraint({
        parse: (param, value) => {
          if (value !== 'foo/bar') {
            throw new Error(`Parameter "${param}" must be decoded`);
          }
        },
        verify: () => undefined,
        toRegExp: () => '[^/]+',
      });

      registerConstraint('decodedOnly', decodedOnly);

      expect(() => {
        match('/files/{path:decodedOnly}', {
          decode: true,
          strict: true,
        })('/files/foo%20bar');
      }).toThrow('Parameter "path" must be decoded');
    });

    it('should throw when strict is set to true', () => {
      expect(() => {
        match('/foo/{path:int}', {
          strict: true,
        })('/foo/foo');
      }).toThrow(/Parameter "path" must be a number, instead got 'string'/);
    });
  });

  describe('option combinations', () => {
    it.each([
      {
        name: 'case-insensitive prefix match without trailing slash',
        pattern: '/API',
        path: '/api/users',
        options: {
          end: false,
          sensitive: false,
        },
        expected: {
          match: true,
          path: '/api',
          params: {},
        },
      },
      {
        name: 'case-sensitive prefix mismatch',
        pattern: '/API',
        path: '/api/users',
        options: {
          end: false,
          sensitive: true,
        },
        expected: {
          match: false,
          params: null,
        },
      },
      {
        name: 'custom delimiter prefix match',
        pattern: '.api',
        path: '.api.users',
        options: {
          delimiter: '.',
          end: false,
          sensitive: true,
        },
        expected: {
          match: true,
          path: '.api',
          params: {},
        },
      },
      {
        name: 'custom delimiter wildcard array',
        pattern: '.api.{*path}',
        path: '.api.users.active',
        options: {
          delimiter: '.',
          wildcardFormat: 'array',
        },
        expected: {
          match: true,
          path: '.api.users.active',
          params: {
            path: ['users', 'active'],
          },
        },
      },
      {
        name: 'trailing false with exact match rejects trailing delimiter',
        pattern: '/api/{version}',
        path: '/api/v1/',
        options: {
          trailing: false,
        },
        expected: {
          match: false,
          params: null,
        },
      },
      {
        name: 'trailing true with exact match accepts trailing delimiter',
        pattern: '/api/{version}',
        path: '/api/v1/',
        options: {
          trailing: true,
        },
        expected: {
          match: true,
          path: '/api/v1/',
          params: {
            version: 'v1',
          },
        },
      },
      {
        name: 'decoded case-insensitive prefix param match',
        pattern: '/API/{name}',
        path: '/api/John%20Doe/profile',
        options: {
          decode: true,
          end: false,
          sensitive: false,
        },
        expected: {
          match: true,
          path: '/api/John%20Doe',
          params: {
            name: 'John Doe',
          },
        },
      },
      {
        name: 'decoded wildcard array with custom delimiter',
        pattern: '.api.{*path}',
        path: '.api.users%2Eactive.profile',
        options: {
          delimiter: '.',
          decode: true,
          wildcardFormat: 'array',
        },
        expected: {
          match: true,
          path: '.api.users%2Eactive.profile',
          params: {
            path: ['users.active', 'profile'],
          },
        },
      },
    ] as const)('$name', ({ pattern, path, options, expected }) => {
      expect(match(pattern, options)(path)).toEqual(expected);
    });
  });

  it('should not match when missing required parameter', () => {
    expectFailure('/hello/{message}', '/hello');
  });

  it('should not match even when all parameters are optional and literal path differs', () => {
    expectFailure('/placeholder/{view:list(foo|bar)?}/{id?}', '/no-match-at-all');
  });

  it('should match optional parameters before trailing delimiter', () => {
    expectSuccess('/say/after/{message?}/{id?}', '/say/after/', {});
  });

  it('should match optional constrained parameter', () => {
    expectSuccess('/{lang?}/articles/{id:int?}', '/en/articles/42', {
      lang: 'en',
      id: '42',
    });

    expectFailure('/{lang?}/articles/{id:int?}', '/en/articles/foo');
  });

  it('should match optional constrained parameter before trailing delimiter', () => {
    expectSuccess(
      '/{lang?}/my-content/shorts/{privacy:list(free|premium)?}/{shortsId?}',
      '/en/my-content/shorts/',
      {
        lang: 'en',
      },
    );
  });

  it('should match optional parameter with chained constraints', () => {
    expectSuccess('/product/{slug:minlength(2):maxlength(11)?}', '/product/lorem-ipsum', {
      slug: 'lorem-ipsum',
    });

    expectSuccess('/product/{slug:minlength(2):maxlength(11)?}', '/product', {});
  });

  it('should throw built-in constraint validation error when strict mode is enabled', () => {
    const brokenInt = createConstraint({
      parse: (param) => {
        throw new Error(`Parameter "${param}" failed runtime validation`);
      },
      verify: () => undefined,
      toRegExp: () => '\\d+',
    });

    registerConstraint('int', brokenInt);

    expect(() => {
      match('/users/{id:int}', { strict: true })('/users/123');
    }).toThrow('Parameter "id" failed runtime validation');
  });

  it('should not throw built-in constraint validation error when strict mode is disabled', () => {
    const brokenInt = createConstraint({
      parse: (param: string) => {
        throw new Error(`Parameter "${param}" failed runtime validation`);
      },
      verify: () => undefined,
      toRegExp: () => '\\d+',
    });

    registerConstraint('int', brokenInt);

    expectFailure('/users/{id:int}', '/users/123');
  });

  it.each([
    { name: 'plain', options: {} },
    { name: 'decoded', options: { decode: true } },
    { name: 'array wildcard', options: { wildcardFormat: 'array' } },
    { name: 'strict', options: { strict: true } },
  ] satisfies { name: string; options: MatchOptions }[])(
    'should leave missing optional params out of the result ($name)',
    ({ options }) => {
      const matcher = match('/search/{term?}/{*rest?}', options);

      expect(matcher('/search')).toStrictEqual({ match: true, path: '/search', params: {} });
      expect(Object.keys(matcher('/search/books').params ?? {})).toEqual(['term']);
    },
  );

  it('should leave a missing constrained optional param out of the result', () => {
    expect(match('/users/{id:int?}')('/users')).toStrictEqual({
      match: true,
      path: '/users',
      params: {},
    });
  });

  describe('edge cases', () => {
    interface EdgeCase {
      name: string;
      route: string;
      path: string;
      options?: MatchOptions;
      params: Record<string, string | string[]>;
      matchedPath?: string;
    }

    const edgeCases: EdgeCase[] = [
      {
        name: 'an absent optional wildcard after text that is not the delimiter',
        route: '/files-{*rest?}',
        path: '/files-',
        params: {},
      },
      {
        name: 'an absent optional param after text that is not the delimiter',
        route: '/search-{term?}',
        path: '/search-',
        params: {},
      },
      {
        name: 'a required param followed by an absent optional param',
        route: '/a/{x}/{y?}',
        path: '/a/b',
        params: { x: 'b' },
      },
      {
        name: 'a required param followed by an absent optional param and a trailing delimiter',
        route: '/a/{x}/{y?}',
        path: '/a/b/',
        params: { x: 'b' },
      },
      {
        name: 'a required param followed by a present optional param',
        route: '/a/{x}/{y?}',
        path: '/a/b/c/',
        params: { x: 'b', y: 'c' },
      },
      {
        name: 'a custom delimiter with an absent optional param',
        route: '.xb.{p0}.{p1?}',
        path: '.XB.S',
        options: { delimiter: '.' },
        params: { p0: 'S' },
      },
      {
        name: 'an optional wildcard that is present but empty',
        route: '/files/{*rest?}',
        path: '/files/',
        params: { rest: '' },
      },
      {
        name: 'a trailing delimiter after a final param',
        route: '/users/{id}',
        path: '/users/42/',
        params: { id: '42' },
      },
      {
        name: 'a trailing delimiter kept by a final wildcard',
        route: '/files/{*path}',
        path: '/files/a/b/',
        params: { path: 'a/b/' },
      },
      {
        name: 'a trailing delimiter in an array wildcard',
        route: '/files/{*path}',
        path: '/files/a/b/',
        options: { wildcardFormat: 'array' },
        params: { path: ['a', 'b', ''] },
      },
      {
        name: 'an empty array wildcard',
        route: '/files/{*path}',
        path: '/files/',
        options: { wildcardFormat: 'array' },
        params: { path: [] },
      },
      {
        name: 'a param followed by a literal that does not start with the delimiter',
        route: '/files/{name}.{ext}',
        path: '/files/a.b.c',
        params: { name: 'a.b', ext: 'c' },
      },
      {
        name: 'a letter delimiter, which matches either case',
        route: 'x{a}x{b}',
        path: 'x1X2',
        options: { delimiter: 'x' },
        params: { a: '1', b: '2' },
      },
      {
        name: 'a line terminator inside a param',
        route: '/users/{id}',
        path: '/users/4\n2',
        params: { id: '4\n2' },
      },
      {
        name: 'a decoded param',
        route: '/users/{name}',
        path: '/users/John%20Doe',
        options: { decode: true },
        params: { name: 'John Doe' },
      },
      {
        name: 'a prefix match',
        route: '/users/{id}',
        path: '/users/42/edit',
        options: { end: false },
        params: { id: '42' },
        matchedPath: '/users/42',
      },
      {
        name: 'param names shared with Object.prototype',
        route: '/u/{constructor}/{toString}',
        path: '/u/1/2',
        params: { constructor: '1', toString: '2' },
      },
      {
        name: 'a constraint pattern with its own group',
        route: '/a/{x:regex((a|b)c)}/{y}',
        path: '/a/bc/z',
        params: { x: 'bc', y: 'z' },
      },
      {
        name: 'text that is not the delimiter before an absent optional param',
        route: '-{p0?}',
        path: '-',
        options: { delimiter: '.' },
        params: {},
      },
      {
        name: 'a letter before an absent optional param',
        route: '/a{id?}',
        path: '/a',
        params: {},
      },
      {
        name: 'a route with an empty delimiter',
        route: '/',
        path: '/',
        options: { delimiter: '' },
        params: {},
      },
      {
        name: 'a leading literal in another case',
        route: '/v1/{id}',
        path: '/V1/42',
        params: { id: '42' },
      },
      {
        name: 'a non-ASCII leading literal in another case',
        route: '/\u00e9/{id}',
        path: '/\u00c9/1',
        params: { id: '1' },
      },
      {
        name: 'a constraint pattern with a named group',
        route: '/a/{x:regex((?<inner>q))}/{y}',
        path: '/a/q/z',
        params: { x: 'q', y: 'z' },
      },
    ];

    it.each(edgeCases)(
      'should match $name',
      ({ route, path, options, params, matchedPath = path }) => {
        expect(match(route, options)(path)).toStrictEqual({
          match: true,
          path: matchedPath,
          params,
        });
      },
    );

    it.each([
      { name: 'a line terminator inside a wildcard', route: '/files/{*path}', path: '/files/a\nb' },
      { name: 'a long s for an s', route: '/users/{id}', path: '/uſers/1' },
      { name: 'a Kelvin sign for a k', route: '/k/{id}', path: '/K/1' },
      {
        name: 'an unterminated class that would swallow the next param',
        route: '/a/{x:regex(a[)}/{y}',
        path: '/a/a[/b',
      },
      { name: 'a path shorter than the leading literal', route: '/users/{id}', path: '/' },
      { name: 'an empty path', route: '/users/{id}', path: '' },
      { name: 'a character one bit away from a letter', route: '/a/{id}', path: '/`/1' },
      { name: 'a path without the text before an optional param', route: '/a{id?}', path: '/' },
      {
        name: 'a path without the separator before an optional wildcard',
        route: '/files-{*rest?}',
        path: '/files/',
      },
      {
        name: 'a path without the separator before an optional param',
        route: '/search-{term?}',
        path: '/search/',
      },
      {
        name: 'an empty path for a route with an empty delimiter',
        route: '/',
        path: '',
        options: { delimiter: '' },
      },
      {
        name: 'a leading literal in another case when sensitive',
        route: '/users/{id}',
        path: '/USERS/42',
        options: { sensitive: true },
      },
    ])('should not match $name', ({ route, path, options }) => {
      expect(match(route, options)(path)).toStrictEqual({ match: false, params: null });
    });

    describe('long paths', () => {
      const tail = 'a'.repeat(200);

      it.each([
        {
          name: 'a long wildcard with a trailing delimiter',
          route: '/files/{*path}',
          path: `/files/${tail}/b/`,
          params: { path: `${tail}/b/` },
        },
        {
          name: 'a line terminator inside a param before a long wildcard',
          route: '/files/{id}/{*path}',
          path: `/files/4\n2/${tail}`,
          params: { id: '4\n2', path: tail },
        },
        {
          name: 'a long wildcard after a leading literal in another case',
          route: '/files/{*path}',
          path: `/FILES/${tail}`,
          params: { path: tail },
        },
        {
          name: 'a long wildcard that is the whole route',
          route: '{*path}',
          path: `/${tail}`,
          params: { path: `/${tail}` },
        },
        {
          name: 'a long array wildcard',
          route: '/files/{*path}',
          path: `/files/${tail}/b`,
          options: { wildcardFormat: 'array' as const },
          params: { path: [tail, 'b'] },
        },
      ])('should match $name', ({ route, path, options, params }) => {
        expect(match(route, options)(path)).toStrictEqual({ match: true, path, params });
      });

      it.each([
        { name: 'a line feed', path: `/files/${tail}\n` },
        { name: 'a line separator', path: `/files/${tail}\u2028` },
        { name: 'another leading literal', path: `/other/${tail}` },
      ])('should not match a long wildcard with $name', ({ path }) => {
        expect(match('/files/{*path}')(path)).toStrictEqual({ match: false, params: null });
      });

      it('should not decode params of a long path the pattern rejects', () => {
        const matcher = match('/files/{name}/{*rest}', { decode: true });

        expect(matcher(`/files/%E0%A4%A/${tail}\n`)).toStrictEqual({ match: false, params: null });
        expect(() => matcher(`/files/%E0%A4%A/${tail}`)).toThrow(URIError);
      });
    });

    it('should call a custom decoder with each raw value alone', () => {
      const calls: unknown[][] = [];
      const decode = function (this: unknown, ...args: string[]): string {
        calls.push([this, ...args]);

        return args[0]!.toUpperCase();
      };

      expect(match('/u/{a}/{*rest}', { decode })('/u/x/y/z')).toStrictEqual({
        match: true,
        path: '/u/x/y/z',
        params: { a: 'X', rest: 'Y/Z' },
      });
      expect(match('/u/{*rest}', { decode, wildcardFormat: 'array' })('/u/y/z')).toStrictEqual({
        match: true,
        path: '/u/y/z',
        params: { rest: ['Y', 'Z'] },
      });
      expect(calls).toStrictEqual([
        [undefined, 'x'],
        [undefined, 'y/z'],
        [undefined, 'y'],
        [undefined, 'z'],
      ]);
    });

    it('should leave a constraint pattern that escapes its group to the regex', () => {
      const inject = createConstraint({
        parse: () => undefined,
        verify: () => undefined,
        toRegExp: () => 'a)|(?:b',
      });

      expect(match('/files/{x:inject}', { constraints: { inject } })('/zzb')).toStrictEqual({
        match: true,
        path: 'b',
        params: {},
      });
    });

    it('should keep the case of the matched path', () => {
      expect(match('/health')('/HEALTH/')).toStrictEqual({
        match: true,
        path: '/HEALTH/',
        params: {},
      });
    });

    it('should return params with the prototype and constructor of a plain object', () => {
      const routes: [string, string, MatchOptions?][] = [
        ['/users/{id}', '/users/1'],
        ['/files/{name}.{ext}', '/files/a.b'],
        ['/users/{id:int}', '/users/1'],
      ];

      for (const [route, path, options] of routes) {
        const { params } = match(route, options)(path);

        expect(Object.getPrototypeOf(params)).toBe(Object.prototype);
        expect(params?.constructor).toBe(Object);
      }
    });

    it('should report an invalid constraint pattern with the named-group source', () => {
      expect(() => match('/a/{x:regex([)}')).toThrow(
        'Invalid regular expression: /^/a/(?<x>[)/?$/i: Unterminated character class',
      );
    });

    it.each([
      [
        '/a/{x:regex(?:abc)}',
        'Invalid regular expression: /^/a/(?<x>?:abc)/?$/i: Nothing to repeat',
      ],
      [
        '/a/{x:d}/{y}',
        'Invalid regular expression: /^/a/(?<x>?:\\d+)/(?<y>[^/]+)/?$/i: Nothing to repeat',
      ],
    ])('should report a constraint pattern that starts with ? for %s', (route, message) => {
      const d = createConstraint({
        parse: () => undefined,
        verify: () => undefined,
        toRegExp: () => '?:\\d+',
      });

      expect(() => match(route, { constraints: { d } })).toThrow(message);
    });

    it('should throw when a decoded value is malformed', () => {
      expect(() => match('/users/{name}', { decode: true })('/users/%E0%A4%A')).toThrow(URIError);
    });
  });

  it.each([
    '/x/{n:regex(\\d*):int}',
    '/x/{n:regex(\\d*):decimal}',
    '/x/{n:regex(\\d*):range(-5,5)}',
  ])('should not pass an empty value to a numeric constraint of %s', (route) => {
    expect(match(route)('/x/')).toEqual({ match: false, params: null });
  });

  it.each(['/x/{*n:min(0)}', '/x/{*n:max(0)}', '/x/{*n:int}'])(
    'should reject an empty value for a numeric constraint of %s in strict mode',
    (route) => {
      expect(() => match(route, { strict: true })('/x/')).toThrow(
        'Parameter "n" must be a number, instead got \'string\'',
      );
    },
  );

  it.each([
    '/posts/{*x:max(10)?}',
    '/posts/{*x:int?}',
    '/posts/{*x:decimal?}',
    '/posts/{*x:uuid?}',
  ])('should leave out an empty optional param of %s without checking its constraints', (route) => {
    expect(match(route, { strict: true })('/posts/')).toEqual({
      match: true,
      path: '/posts/',
      params: {},
    });
    expect(match(route, { strict: true })('/posts')).toEqual({
      match: true,
      path: '/posts',
      params: {},
    });
  });

  it('should keep an empty optional param without constraints', () => {
    expect(match('/posts/{*x?}', { strict: true })('/posts/')).toEqual({
      match: true,
      path: '/posts/',
      params: { x: '' },
    });
  });

  it.each(['1.5', '1e3'])('should reject %s for an int param in strict mode', (id) => {
    expect(() => match('/users/{id:int}', { strict: true })(`/users/${id}`)).toThrow(
      `Parameter "id" must be an integer written as plain digits (like 42 or -7), instead got '${id}'`,
    );
    expect(match('/users/{id:int}')(`/users/${id}`)).toEqual({ match: false, params: null });
  });

  describe('constraint lookup', () => {
    it('should keep the constraint resolved when the matcher was created', () => {
      const matcher = match('/users/{id:int}');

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

      expect(matcher('/users/123')).toEqual({
        match: true,
        path: '/users/123',
        params: { id: '123' },
      });
      expect(match('/users/{id:int}')('/users/123')).toEqual({ match: false, params: null });
    });

    it('should require a constraint to be registered before the matcher is created', () => {
      expect(() => match('/users/{id:late}')).toThrow(
        "Constraint 'late' declared for 'id' parameter is not registered",
      );

      registerConstraint('late', int);

      expect(match('/users/{id:late}')('/users/123').match).toBe(true);
    });

    it('should keep a constraint unregistered after the matcher was created', () => {
      registerConstraint('late', int);

      const matcher = match('/users/{id:late}');

      unregisterConstraint('late');

      expect(matcher('/users/123').match).toBe(true);
      expect(matcher('/users/abc')).toEqual({ match: false, params: null });
    });

    it.each([false, true])(
      'should reject invalid constraint params when the matcher is created (strict: %s)',
      (strict) => {
        expect(() => match('/users/{id:range(a,b)?}', { strict })).toThrow(
          "Constraint 'range' declared for 'id' expects numeric parameters",
        );
      },
    );

    it.each([
      { route: '/users/{id:unknown:range(a,b)}', strict: false, message: 'is not registered' },
      { route: '/users/{id:unknown:range(a,b)}', strict: true, message: 'is not registered' },
      { route: '/users/{id:range(a,b):unknown}', strict: false, message: 'expects numeric' },
      { route: '/users/{id:range(a,b):unknown}', strict: true, message: 'expects numeric' },
    ])(
      'should report the first error of $route (strict: $strict)',
      ({ route, strict, message }) => {
        expect(() => match(route, { strict })).toThrow(message);
      },
    );
  });

  it.each([
    { pattern: '/u/{id}/edit', path: '/u/edit' },
    { pattern: '/users/{id}', path: '/users' },
    { pattern: '/users/{id:int}', path: '/users' },
    { pattern: '/files/{*path}', path: '/files' },
  ])(
    'should return failed match instead of throwing when the required parameter of $pattern is absent from $path',
    ({ pattern, path }) => {
      expect(match(pattern)(path)).toEqual({ match: false, params: null });
      expect(match(pattern, { strict: true })(path)).toEqual({ match: false, params: null });
    },
  );

  it.each([
    { route: '/users/{id:notRegistered}', strict: false, param: 'id' },
    { route: '/users/{id:notRegistered}', strict: true, param: 'id' },
    { route: '/files/{*path:notRegistered}', strict: false, param: 'path' },
    { route: '/files/{*path:notRegistered}', strict: true, param: 'path' },
  ])(
    'should throw when $route has a constraint that is not registered (strict: $strict)',
    ({ route, strict, param }) => {
      expect(() => match(route, { strict })).toThrow(
        `[Match] Constraint 'notRegistered' declared for '${param}' parameter is not registered.`,
      );
    },
  );

  it('should fallback to the default parameter pattern when registered constraint returns empty regexp', () => {
    const emptyRegExpConstraint = createConstraint({
      parse: () => undefined,
      verify: () => undefined,
      toRegExp: () => '',
    });

    registerConstraint('empty-regexp', emptyRegExpConstraint);

    expectSuccess('/users/{id:empty-regexp}', '/users/abc', {
      id: 'abc',
    });
  });

  it('should match optional parameter without previous literal segment', () => {
    expectSuccess('{id?}', 'abc', {
      id: 'abc',
    });
  });

  it('should match missing optional parameter without previous literal segment', () => {
    expectSuccess('{id?}', '', {
      id: undefined,
    });
  });

  it.each([
    {
      pattern: '/hello/{say}',
      path: '/hello/world',
      matches: {
        match: true,
        path: '/hello/world',
        params: {
          say: 'world',
        },
      },
    },
    {
      pattern: '/',
      path: '/',
      matches: {
        match: true,
        path: '/',
        params: {},
      },
    },
    {
      pattern: '/page/settings/{number:range(1,100)?}',
      path: '/page/settings/50',
      matches: {
        match: true,
        path: '/page/settings/50',
        params: {
          number: '50',
        },
      },
    },
    {
      pattern: '/page/settings/{number:regex([0-9]+)?}',
      path: '/page/settings/50',
      matches: {
        match: true,
        path: '/page/settings/50',
        params: {
          number: '50',
        },
      },
    },
    {
      pattern: '/page/settings/{number:regex(([0-9]+))?}',
      path: '/page/settings/50',
      matches: {
        match: true,
        path: '/page/settings/50',
        params: {
          number: '50',
        },
      },
    },
    {
      pattern:
        '/page/settings/{id:regex(^[0-9a-f]{8}-[0-9a-f]{4}-[0-5][0-9a-f]{3}-[089ab][0-9a-f]{3}-[0-9a-f]{12}$)?}',
      path: '/page/settings/d3aa88e2-c754-41e0-8ba6-4198a34aa0a2',
      matches: {
        match: true,
        path: '/page/settings/d3aa88e2-c754-41e0-8ba6-4198a34aa0a2',
        params: {
          id: 'd3aa88e2-c754-41e0-8ba6-4198a34aa0a2',
        },
      },
    },
    {
      pattern: '/page/settings/{number:range(1,100)?}',
      path: '/page/settings',
      matches: {
        match: true,
        path: '/page/settings',
        params: {},
      },
    },
    {
      pattern: '/products/{id:int}',
      path: '/products/42',
      matches: {
        match: true,
        path: '/products/42',
        params: { id: '42' },
      },
    },
    {
      pattern: '/products/{id:min(1)}',
      path: '/products/42',
      matches: {
        match: true,
        path: '/products/42',
        params: { id: '42' },
      },
    },
    {
      pattern: '/products/{value:decimal}',
      path: '/products/9.99',
      matches: {
        match: true,
        path: '/products/9.99',
        params: { value: '9.99' },
      },
    },
    {
      pattern: '/products/{value:decimal:max(10)}',
      path: '/products/9.99',
      matches: {
        match: true,
        path: '/products/9.99',
        params: { value: '9.99' },
      },
    },
    {
      pattern: '/products/{value:decimal:min(1)}',
      path: '/products/9.99',
      matches: {
        match: true,
        path: '/products/9.99',
        params: { value: '9.99' },
      },
    },
    {
      pattern: '/products/{value:decimal:min(1):max(10)}',
      path: '/products/9.99',
      matches: {
        match: true,
        path: '/products/9.99',
        params: { value: '9.99' },
      },
    },
    {
      pattern: '/product/{slug:minlength(2)}',
      path: '/product/lorem-ipsum',
      matches: {
        match: true,
        path: '/product/lorem-ipsum',
        params: { slug: 'lorem-ipsum' },
      },
    },
    {
      pattern: '/product/{slug:minlength(2):maxlength(11)}',
      path: '/product/lorem-ipsum',
      matches: {
        match: true,
        path: '/product/lorem-ipsum',
        params: { slug: 'lorem-ipsum' },
      },
    },
    {
      pattern: '/users/{id:uuid}',
      path: '/users/7d444840-9dc0-11d1-b245-5ffdce74fad2',
      matches: {
        match: true,
        path: '/users/7d444840-9dc0-11d1-b245-5ffdce74fad2',
        params: { id: '7d444840-9dc0-11d1-b245-5ffdce74fad2' },
      },
    },
    {
      pattern: '/search/{type:list(view|expanded|details)}',
      path: '/search/view',
      matches: {
        match: true,
        path: '/search/view',
        params: {
          type: 'view',
        },
      },
    },
    {
      pattern: '/search/{*wildcard}',
      path: '/search/anything/goes/here',
      matches: {
        match: true,
        path: '/search/anything/goes/here',
        params: {
          wildcard: 'anything/goes/here',
        },
      },
    },
    {
      pattern: '/search/{*wildcard?}',
      path: '/search',
      matches: {
        match: true,
        path: '/search',
        params: {
          wildcard: undefined,
        },
      },
    },
    {
      pattern: '/search/{name}/{lastname?}',
      path: '/search',
      matches: {
        match: false,
        params: null,
      },
    },
    {
      pattern: '/search/{page?}/{term?}',
      path: '/search',
      matches: {
        match: true,
        path: '/search',
        params: {
          page: undefined,
          term: undefined,
        },
      },
    },
    {
      pattern: '/search/{page?}/{term?}',
      path: '/search/videos',
      matches: {
        match: true,
        path: '/search/videos',
        params: {
          page: 'videos',
          term: undefined,
        },
      },
    },
    {
      pattern: '/search/{page?}/{term?}',
      path: '/search/videos/newest',
      matches: {
        match: true,
        path: '/search/videos/newest',
        params: {
          page: 'videos',
          term: 'newest',
        },
      },
    },
  ])('should match route pattern $pattern', ({ pattern, path, matches }) => {
    expect(match(pattern)(path)).toEqual(matches);
  });

  it.each([
    {
      pattern: '.hello.{say}',
      path: '.hello.world',
      matches: {
        match: true,
        path: '.hello.world',
        params: {
          say: 'world',
        },
      },
    },
    {
      pattern: '.page.settings.{number:range(1,100)?}',
      path: '.page.settings.50',
      matches: {
        match: true,
        path: '.page.settings.50',
        params: {
          number: '50',
        },
      },
    },
    {
      pattern: '.page.settings.{number:range(1,100)?}',
      path: '.page.settings',
      matches: {
        match: true,
        path: '.page.settings',
        params: {},
      },
    },
    {
      pattern: '.search.{type:list(view|expanded|details)}',
      path: '.search.view',
      matches: {
        match: true,
        path: '.search.view',
        params: {
          type: 'view',
        },
      },
    },
    {
      pattern: '.search.{*wildcard}',
      path: '.search.anything.goes.here',
      matches: {
        match: true,
        path: '.search.anything.goes.here',
        params: {
          wildcard: 'anything.goes.here',
        },
      },
    },
    {
      pattern: '.search.{*wildcard?}',
      path: '.search',
      matches: {
        match: true,
        path: '.search',
        params: {
          wildcard: undefined,
        },
      },
    },
  ])('should match route pattern $pattern with custom delimiter', ({ pattern, path, matches }) => {
    expect(match(pattern, { delimiter: '.' })(path)).toEqual(matches);
  });

  it.each([
    {
      pattern: '/hello/{say}',
      path: `/hello/${encodeURIComponent('joão')}`,
      matches: {
        match: true,
        path: `/hello/${encodeURIComponent('joão')}`,
        params: {
          say: encodeURIComponent('joão'),
        },
      },
    },
    {
      pattern: '/path/{path}',
      path: `/path/${encodeURIComponent('foo/bar')}`,
      matches: {
        match: true,
        path: `/path/${encodeURIComponent('foo/bar')}`,
        params: {
          path: encodeURIComponent('foo/bar'),
        },
      },
    },
  ])(
    'should match route pattern with encoded params without decoding by default',
    ({ pattern, path, matches }) => {
      expect(match(pattern)(path)).toEqual(matches);
    },
  );

  describe('custom constraints', () => {
    const uuidish = createConstraint({
      parse: (param, value) => {
        if (typeof value !== 'string' || !/^[a-f0-9]{8}$/.test(value)) {
          throw new Error(`Parameter "${param}" must be uuidish`);
        }
      },
      verify: () => undefined,
      toRegExp: () => '[a-f0-9]{8}',
    });

    afterEach(() => {
      unregisterConstraint('uuidish');
    });

    it('should match custom registered constraint', () => {
      registerConstraint('uuidish', uuidish);

      expectSuccess('/users/{id:uuidish}', '/users/a1b2c3d4', {
        id: 'a1b2c3d4',
      });
    });

    it('should not match custom registered constraint when regexp fails', () => {
      registerConstraint('uuidish', uuidish);

      expectFailure('/users/{id:uuidish}', '/users/not-valid');
    });

    it('should not match custom registered constraint when validation fails after regexp match', () => {
      const constraint = createConstraint({
        parse: () => {
          throw new Error('forced failure');
        },
        verify: () => undefined,
        toRegExp: () => '[a-z]+',
      });

      registerConstraint('uuidish', constraint);

      expectFailure('/users/{id:uuidish}', '/users/abcdef');
    });

    it('should throw custom constraint validation error when strict mode is enabled', () => {
      const constraint = createConstraint({
        parse: (param: string, value: string | number | boolean | undefined) => {
          if (value !== 'valid') {
            throw new Error(`Parameter "${param}" must be valid`);
          }
        },
        verify: () => undefined,
        toRegExp: () => '[a-z]+',
      });

      registerConstraint('uuidish', constraint);

      expect(() => {
        match('/users/{id:uuidish}', { strict: true })('/users/invalid');
      }).toThrow('Parameter "id" must be valid');
    });

    it('should not throw custom constraint validation error when strict mode is disabled', () => {
      const constraint = createConstraint({
        parse: (param, value) => {
          if (value !== 'valid') {
            throw new Error(`Parameter "${param}" must be valid`);
          }
        },
        verify: () => undefined,
        toRegExp: () => '[a-z]+',
      });

      registerConstraint('uuidish', constraint);

      expectFailure('/users/{id:uuidish}', '/users/invalid');
    });

    it('should match custom constraint when strict mode is enabled and value is valid', () => {
      const constraint = createConstraint({
        parse: (param, value) => {
          if (value !== 'valid') {
            throw new Error(`Parameter "${param}" must be valid`);
          }
        },
        verify: () => undefined,
        toRegExp: () => '[a-z]+',
      });

      registerConstraint('uuidish', constraint);

      expectSuccess(
        '/users/{id:uuidish}',
        '/users/valid',
        {
          id: 'valid',
        },
        {
          strict: true,
        },
      );
    });

    it('should throw in strict mode when regexp does not match', () => {
      registerConstraint('uuidish', uuidish);

      expect(() => {
        match('/users/{id:uuidish}', { strict: true })('/users/not-valid');
      }).toThrow();
    });

    it('should handle optional custom constrained params when missing', () => {
      registerConstraint('uuidish', uuidish);

      expectSuccess('/users/{id:uuidish?}', '/users', {
        id: undefined,
      });
    });

    it('should handle optional custom constrained params when present', () => {
      registerConstraint('uuidish', uuidish);

      expectSuccess('/users/{id:uuidish?}', '/users/a1b2c3d4', {
        id: 'a1b2c3d4',
      });
    });
  });

  describe('constraints option', () => {
    const rgb = createConstraint({
      parse: (paramName, value) => {
        if (!/^[0-9a-f]+$/i.test(String(value))) {
          throw new Error(`${paramName} must be hex`);
        }
      },
      verify: () => undefined,
      toRegExp: () => '[0-9a-fA-F]+',
    });

    it('should resolve scoped constraints without registering them', () => {
      const matcher = match('/color/{value:rgb}', { constraints: { rgb } });

      expect(matcher('/color/ff00aa')).toMatchObject({ match: true, params: { value: 'ff00aa' } });
      expect(matcher('/color/zz')).toEqual({ match: false, params: null });
      expect(hasConstraint('rgb')).toBe(false);
    });

    it('should use scoped constraints in strict mode', () => {
      const matcher = match('/color/{value:rgb}', { strict: true, constraints: { rgb } });

      expect(matcher('/color/ff')).toMatchObject({ match: true });
      expect(() => matcher('/color/zz')).toThrow('value must be hex');
    });

    it('should prefer scoped constraints over registered ones', () => {
      expect(match('/{id:int}', { constraints: { int: rgb } })('/ff')).toMatchObject({
        match: true,
        params: { id: 'ff' },
      });
    });

    it('should fall back to registered constraints', () => {
      expect(match('/{id:int}', { constraints: { rgb } })('/abc')).toEqual({
        match: false,
        params: null,
      });
    });

    it('should keep scoped constraints isolated between matchers', () => {
      const rejectAll = createConstraint({
        parse: () => {
          throw new Error('never');
        },
        verify: () => undefined,
        toRegExp: () => '[0-9a-f]+',
      });

      expect(match('/{v:rgb}', { constraints: { rgb } })('/ff')).toMatchObject({ match: true });
      expect(match('/{v:rgb}', { constraints: { rgb: rejectAll } })('/ff')).toEqual({
        match: false,
        params: null,
      });
    });
  });

  describe('param names', () => {
    const expectInvalidName = (route: string, name: string, options?: MatchOptions): void => {
      let thrown: unknown;

      try {
        match(route, options);
      } catch (error) {
        thrown = error;
      }

      expect(thrown).toBeInstanceOf(PathKitError);
      expect(thrown).toMatchObject({
        code: 'invalid-pattern',
        param: name,
        message: `[Match] Parameter name '${name}' is not a valid JavaScript identifier.`,
      });
    };

    it.each([
      ['/{my-name}', 'my-name'],
      ['/{a.b}', 'a.b'],
      ['/{1a}', '1a'],
      ['/{a b}', 'a b'],
      ['/{😀}', '😀'],
      ['/a/{na-me}', 'na-me'],
      ['/{a>x}', 'a>x'],
      ['/u/{a>x?}', 'a>x'],
      ['/{x}-{a>b}', 'a>b'],
      ['/{a>x|}-{b}', 'a>x|'],
      ['/{x}-{b>[}', 'b>['],
      ['/files/{*my-path}', 'my-path'],
      ['/files/{*my-path?}', 'my-path'],
      ['/{ok}/{my-name:int}', 'my-name'],
      ['/{ok}-{my-name}', 'my-name'],
    ])('should throw a PathKitError for %s', (route, name) => {
      expectInvalidName(route, name);
    });

    it.each([{ end: false }, { strict: true }, { decode: true }, { sensitive: true }])(
      'should throw a PathKitError with %o',
      (options) => {
        expectInvalidName('/{my-name}', 'my-name', options);
      },
    );

    it.each(['é', 'café', '𝒜', '℘', 'a·b', 'a\u200Cb', 'a\u200Db', 'ab\u0301', '$x', '_', 'class'])(
      'should match a param named %s',
      (name) => {
        expectSuccess(`/{${name}}`, '/v', { [name]: 'v' });
      },
    );

    it('should keep reporting an unregistered constraint first', () => {
      expect(() => match('/{my-name}/{id:nope}')).toThrow(
        "[Match] Constraint 'nope' declared for 'id' parameter is not registered.",
      );
    });

    it('should keep reporting a constraint pattern that fails to compile first', () => {
      expect(() => match('/{a}/{b:regex((?<b>x))}')).toThrow('Duplicate capture group name');
    });
  });

  describe('defensive branches', () => {
    it('should throw when duplicate parameter names are declared', () => {
      // @ts-expect-error: tests the runtime error for input the types reject
      expect(() => match('/users/{id}/posts/{id}')).toThrow(
        /Duplicate parameter 'id' found in the route/,
      );
    });
  });
});
