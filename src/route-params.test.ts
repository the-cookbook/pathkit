import compile, { type CompileParams } from './compile';
import match, { type MatchOptions, type MatchResult } from './match';
import { createConstraint } from './constraints';
import type { InferCompileParams, InferMatchParams, RouteParams } from './route-params';

const lenient = createConstraint({
  parse: () => undefined,
  verify: () => undefined,
  toRegExp: () => '',
});

describe('route types', () => {
  describe('RouteParams', () => {
    it('should describe each param in route order', () => {
      expectTypeOf<RouteParams<'/u/{id:int:range(1,100)}/{*rest?}'>>().toEqualTypeOf<
        [
          {
            name: 'id';
            optional: false;
            wildcard: false;
            constraints: [{ type: 'int'; params: '' }, { type: 'range'; params: '1,100' }];
          },
          { name: 'rest'; optional: true; wildcard: true; constraints: [] },
        ]
      >();
    });

    it('should read constraint params that hold braces, parentheses and colons', () => {
      expectTypeOf<RouteParams<'/{code:regex(^\\d{3}$)}'>>().toEqualTypeOf<
        [
          {
            name: 'code';
            optional: false;
            wildcard: false;
            constraints: [{ type: 'regex'; params: '^\\d{3}$' }];
          },
        ]
      >();
      expectTypeOf<RouteParams<'/{p:regex((a|b):c)}'>>().toEqualTypeOf<
        [
          {
            name: 'p';
            optional: false;
            wildcard: false;
            constraints: [{ type: 'regex'; params: '(a|b):c' }];
          },
        ]
      >();
    });

    it('should not count an escaped parenthesis', () => {
      expectTypeOf<RouteParams<'/{p:regex(a\\)b)}'>>().toEqualTypeOf<
        [
          {
            name: 'p';
            optional: false;
            wildcard: false;
            constraints: [{ type: 'regex'; params: 'a\\)b' }];
          },
        ]
      >();
    });

    it('should trim constraint params as the parser does', () => {
      expectTypeOf<RouteParams<'/{p:list( a|b　)}'>>().toEqualTypeOf<
        [
          {
            name: 'p';
            optional: false;
            wildcard: false;
            constraints: [{ type: 'list'; params: 'a|b' }];
          },
        ]
      >();
    });

    it('should treat an escaped brace as literal text', () => {
      expectTypeOf<RouteParams<'/\\{id}'>>().toEqualTypeOf<[]>();
      expectTypeOf<RouteParams<'/\\\\{id}'>>().toEqualTypeOf<
        [{ name: 'id'; optional: false; wildcard: false; constraints: [] }]
      >();
    });

    it('should keep any non-token character in names', () => {
      expectTypeOf<RouteParams<'/{a.b-c d}'>>().toEqualTypeOf<
        [{ name: 'a.b-c d'; optional: false; wildcard: false; constraints: [] }]
      >();
    });

    it('should be never for invalid routes', () => {
      expectTypeOf<RouteParams<'/{id'>>().toBeNever();
      expectTypeOf<RouteParams<'/{}'>>().toBeNever();
      expectTypeOf<RouteParams<'/{:int}'>>().toBeNever();
      expectTypeOf<RouteParams<'/{id?:int}'>>().toBeNever();
      expectTypeOf<RouteParams<'/{id:}'>>().toBeNever();
      expectTypeOf<RouteParams<'/{id:regex(a}'>>().toBeNever();
      expectTypeOf<RouteParams<'/{id}/{id}'>>().toBeNever();
      expectTypeOf<RouteParams<'/a\\'>>().toBeNever();
    });

    it('should stay loose for routes typed as string', () => {
      expectTypeOf<RouteParams<string>>().toEqualTypeOf<
        {
          name: string;
          optional: boolean;
          wildcard: boolean;
          constraints: readonly { type: string; params: string }[];
        }[]
      >();
    });
  });

  describe('compile', () => {
    it('should infer params from the route literal', () => {
      const toUser = compile('/users/{id:int}');

      expect(toUser({ id: 42 })).toBe('/users/42');
      expectTypeOf(toUser).toBeCallableWith({ id: '42' });
      // @ts-expect-error: unknown param name
      expectTypeOf(toUser).toBeCallableWith({ userId: 42 });
      // @ts-expect-error: unknown param name next to a valid one
      expect(toUser({ id: 42, userId: 42 })).toBe('/users/42');
      // @ts-expect-error: a boolean is not numeric
      expectTypeOf(toUser).toBeCallableWith({ id: true });
      // @ts-expect-error: a non-numeric string
      expectTypeOf(toUser).toBeCallableWith({ id: 'abc' as string });
      // @ts-expect-error: id is required
      expectTypeOf(toUser).toBeCallableWith({});
      // @ts-expect-error: params are required
      expectTypeOf(toUser).toBeCallableWith();
    });

    it('should infer each param of a complex route', () => {
      expectTypeOf<
        InferCompileParams<'/stores/{storeId:int}/products/{productId:uuid}/{view:list(summary|details)?}'>
      >().toEqualTypeOf<{
        storeId: number | `${number}`;
        productId: string;
        view?: 'summary' | 'details' | null | undefined;
      }>();
    });

    it('should accept numbers and booleans for list values that print as them', () => {
      expectTypeOf<InferCompileParams<'/{p:list(1|2|true|x)}'>>().toEqualTypeOf<{
        p: '1' | '2' | 'true' | 'x' | 1 | 2 | true;
      }>();
      expect(compile('/{p:list(1|2|true|x)}')({ p: true })).toBe('/true');
    });

    it('should intersect the inputs of chained constraints', () => {
      expectTypeOf<InferCompileParams<'/{n:int:list(1|x)}'>>().toEqualTypeOf<{ n: '1' | 1 }>();
      expectTypeOf<InferCompileParams<'/{n:uuid:minlength(3)}'>>().toEqualTypeOf<{ n: string }>();
    });

    it('should keep the base type for constraints it cannot narrow', () => {
      expectTypeOf<
        InferCompileParams<'/{a}/{b:regex(^\\d+$)}/{c:maxlength(3)}/{d:custom}'>
      >().toEqualTypeOf<{
        a: string | number | boolean;
        b: string | number | boolean;
        c: string | number | boolean;
        d: string | number | boolean;
      }>();
      expect(compile('/{b:regex(^\\d+$)}')({ b: 123 })).toBe('/123');
    });

    it('should accept a string or an array for a wildcard', () => {
      const toFile = compile('/files/{*path}');

      expect(toFile({ path: ['a', 'b'] as const })).toBe('/files/a/b');
      expect(toFile({ path: 'a/b' })).toBe('/files/a/b');
    });

    it('should make params optional when every param is', () => {
      const toSearch = compile('/search/{term?}');

      expect(toSearch()).toBe('/search');
      expect(toSearch({ term: null })).toBe('/search');
      expect(toSearch({ term: undefined })).toBe('/search');
      expect(compile('/health')()).toBe('/health');
    });

    it('should give a scoped constraint the base type, even under a built-in name', () => {
      expect(compile('/{id:int}', { constraints: { int: lenient } })({ id: 'abc' })).toBe('/abc');
    });

    it('should reject an invalid route', () => {
      // @ts-expect-error: invalid route
      expect(() => compile('/users/{id')).toThrow('Invalid route pattern');
    });

    it('should still check option names', () => {
      // @ts-expect-error: unknown option next to a valid one
      expect(compile('/a', { prune: false, delimter: '.' })()).toBe('/a');
    });

    it('should keep loose types for routes typed as string', () => {
      const route = '/users/{id}' as string;

      expectTypeOf(compile(route)).toEqualTypeOf<(params?: CompileParams) => string>();
    });
  });

  describe('match', () => {
    it('should infer params from the route literal', () => {
      const result = match('/users/{id:int}')('/users/42');

      expect(result).toEqual({ match: true, path: '/users/42', params: { id: '42' } });
      expectTypeOf(result).toEqualTypeOf<MatchResult<{ id: string }>>();

      if (result.match) {
        expectTypeOf(result.params.id).toEqualTypeOf<string>();
        // @ts-expect-error: undeclared param
        expect(result.params.nonexistent).toBeUndefined();
      }
    });

    it('should type a missing optional param as an optional key', () => {
      expectTypeOf<InferMatchParams<'/search/{term?}'>>().toEqualTypeOf<{ term?: string }>();
    });

    it('should narrow list params to their values', () => {
      expectTypeOf<InferMatchParams<'/{page:list(home|dashboard)}'>>().toEqualTypeOf<{
        page: 'home' | 'dashboard';
      }>();
      expect(match('/{page:list(home|dashboard)}')('/HOME').match).toBe(false);
    });

    it('should type a wildcard by its format', () => {
      expectTypeOf<InferMatchParams<'/files/{*path}'>>().toEqualTypeOf<{ path: string }>();

      const result = match('/files/{*path}', { wildcardFormat: 'array' })('/files/a/b');

      expectTypeOf(result).toEqualTypeOf<MatchResult<{ path: string[] }>>();
      expect(result.params).toEqual({ path: ['a', 'b'] });
    });

    it('should allow either wildcard format when the options are not literal', () => {
      const options: MatchOptions = {};

      expectTypeOf(match('/files/{*path}', options)('/files/a')).toEqualTypeOf<
        MatchResult<{ path: string | string[] }>
      >();
      expectTypeOf<InferMatchParams<'/files/{*path}', MatchOptions>>().toEqualTypeOf<{
        path: string | string[];
      }>();
    });

    it('should not narrow a scoped constraint, even under a built-in name', () => {
      const result = match('/{p:list(a|b)}', { constraints: { list: lenient } })('/c');

      expectTypeOf(result).toEqualTypeOf<MatchResult<{ p: string }>>();
      expect(result.params).toEqual({ p: 'c' });
    });

    it('should reject an invalid route', () => {
      // @ts-expect-error: duplicate param name
      expect(() => match('/{id}/{id}')).toThrow('Duplicate parameter');
    });

    it('should still check option names', () => {
      // @ts-expect-error: unknown option next to a valid one
      expect(match('/a', { strict: true, trailng: false })('/a').match).toBe(true);
    });

    it('should keep loose types for routes typed as string', () => {
      const route = '/users/{id}' as string;

      expectTypeOf(match(route)).returns.toEqualTypeOf<MatchResult>();
    });
  });
});
