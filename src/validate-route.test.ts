import validateRoute from './validate-route';
import { createConstraint, registerConstraint, unregisterConstraint } from './constraints/registry';
import regex from './constraints/regex';
import match from './match';
import { PathKitError } from './errors';
import type { ConstraintOptions } from './contracts';

const expectInvalidConstraint = (
  route: string,
  message: string,
  options?: ConstraintOptions,
): void => {
  try {
    validateRoute(route, options);
  } catch (error) {
    expect(error).toBeInstanceOf(PathKitError);
    expect(error).toMatchObject({ code: 'invalid-constraint', param: 'id', message });

    return;
  }

  expect.unreachable(`validateRoute('${route}') should throw`);
};

describe('validate-route', () => {
  afterEach(() => {
    unregisterConstraint('test');
    unregisterConstraint('throws-error');
    unregisterConstraint('throws-string');
  });

  describe('route pattern', () => {
    it('should not throw on valid literal route pattern', () => {
      expect(() => {
        validateRoute('/articles');
      }).not.toThrow();
    });

    it('should not throw on valid parameter route pattern without constraints', () => {
      expect(() => {
        validateRoute('/articles/{slug}');
      }).not.toThrow();
    });

    it.each(['/{my-name}', '/{a.b}', '/{1a}'])(
      'should accept %s, whose param name only match() rejects',
      (route) => {
        expect(() => {
          validateRoute(route);
        }).not.toThrow();
      },
    );

    it('should not throw on valid optional parameter route pattern without constraints', () => {
      expect(() => {
        validateRoute('/articles/{slug?}');
      }).not.toThrow();
    });

    it('should not throw on valid wildcard parameter route pattern without constraints', () => {
      expect(() => {
        validateRoute('/files/{*path}');
      }).not.toThrow();
    });

    it('should throw error on not closed parameter signature', () => {
      expect(() => {
        validateRoute('/say/{message');
      }).toThrow();
    });

    it('should throw error on malformed parameter signature', () => {
      expect(() => {
        validateRoute('/say/{message()}');
      }).toThrow();
    });

    it('should throw error on invalid constraint', () => {
      expect(() => {
        validateRoute('/say/{message:()}');
      }).toThrow();

      expect(() => {
        validateRoute('/say/{message:$()}');
      }).toThrow();
    });
  });

  describe('parameter constraint', () => {
    it('should not throw when registered constraint verifies successfully', () => {
      const verify = () => undefined;

      const constraint = createConstraint({
        parse: () => undefined,
        verify,
        toRegExp: () => '[a-z0-9-]+',
      });

      registerConstraint('test', constraint);

      expect(() => {
        validateRoute('/articles/{slug:test}');
      }).not.toThrow();
    });

    it('should call verify with parameter name and constraint params', () => {
      const calls: [paramName: string, params: string][] = [];

      const constraint = createConstraint({
        parse: () => undefined,
        verify: (paramName, params) => {
          calls.push([paramName, params]);
        },
        toRegExp: () => '[a-z0-9-]+',
      });

      registerConstraint('test', constraint);

      validateRoute('/articles/{slug:test(foo)}');

      expect(calls).toEqual([['slug', 'foo']]);
    });

    it('should call verify for each constraint declared on a parameter', () => {
      const calls: [paramName: string, params: string][] = [];

      const constraint = createConstraint({
        parse: () => undefined,
        verify: (paramName, params) => {
          calls.push([paramName, params]);
        },
        toRegExp: () => '[a-z0-9-]+',
      });

      registerConstraint('test', constraint);

      validateRoute('/articles/{slug:test(foo):test(bar)}');

      expect(calls).toEqual([
        ['slug', 'foo'],
        ['slug', 'bar'],
      ]);
    });

    it('should call verify for each constrained parameter segment', () => {
      const calls: [paramName: string, params: string][] = [];

      const constraint = createConstraint({
        parse: () => undefined,
        verify: (paramName, params) => {
          calls.push([paramName, params]);
        },
        toRegExp: () => '[a-z0-9-]+',
      });

      registerConstraint('test', constraint);

      validateRoute('/articles/{category:test(news)}/{slug:test(featured)}');

      expect(calls).toEqual([
        ['category', 'news'],
        ['slug', 'featured'],
      ]);
    });

    it('should throw error on unknown constraint type', () => {
      expect(() => {
        validateRoute('/say/{message:foo}');
      }).toThrow(
        '[Constraint]: Unknown constraint type: "foo" for route pattern "/say/{message:foo}"',
      );
    });

    it('should throw error on unknown constraint type after verifying previous registered constraints', () => {
      const calls: [paramName: string, params: string][] = [];

      const constraint = createConstraint({
        parse: () => undefined,
        verify: (paramName, params) => {
          calls.push([paramName, params]);
        },
        toRegExp: () => '[a-z0-9-]+',
      });

      registerConstraint('test', constraint);

      expect(() => {
        validateRoute('/articles/{slug:test(foo):unknown}');
      }).toThrow(
        '[Constraint]: Unknown constraint type: "unknown" for route pattern "/articles/{slug:test(foo):unknown}"',
      );

      expect(calls).toEqual([['slug', 'foo']]);
    });

    it('should throw error on invalid built-in constraint params', () => {
      expect(() => {
        validateRoute('/say/{message:range(1,2,3)}');
      }).toThrow();
    });

    it('should wrap error thrown by constraint verify with route context', () => {
      const constraint = createConstraint({
        parse: () => undefined,
        verify: () => {
          throw new Error('Invalid test constraint params');
        },
        toRegExp: () => '[a-z0-9-]+',
      });

      registerConstraint('throws-error', constraint);

      expect(() => {
        validateRoute('/articles/{slug:throws-error(foo)}');
      }).toThrow('Invalid test constraint params.\n Route: /articles/{slug:throws-error(foo)}');
    });

    it('should rethrow non-error thrown by constraint verify', () => {
      const constraint = createConstraint({
        parse: () => undefined,
        verify: () => {
          // eslint-disable-next-line @typescript-eslint/only-throw-error
          throw 'Invalid thrown value';
        },
        toRegExp: () => '[a-z0-9-]+',
      });

      registerConstraint('throws-string', constraint);

      try {
        validateRoute('/articles/{slug:throws-string(foo)}');

        throw new Error('Expected validateRoute to throw.');
      } catch (error) {
        expect(error).toBe('Invalid thrown value');
      }
    });
  });

  describe('regex patterns', () => {
    it('should reject a pattern that is not a valid regular expression', () => {
      expectInvalidConstraint(
        '/u/{id:regex([)}',
        'Invalid regular expression: /^(?:[)$/: Unterminated character class.\n Route: /u/{id:regex([)}',
      );
      expectInvalidConstraint(
        '/u/{id:regex(*)}',
        'Invalid regular expression: /^(?:*)$/: Nothing to repeat.\n Route: /u/{id:regex(*)}',
      );
      expectInvalidConstraint(
        '/u/{id:int:regex([z-a])}',
        'Invalid regular expression: /^(?:[z-a])$/: Range out of order in character class.\n Route: /u/{id:int:regex([z-a])}',
      );
    });

    it('should accept valid patterns', () => {
      for (const route of [
        '/u/{id:regex([a-z-]+)}',
        '/u/{id:regex(^\\d+$)}',
        '/u/{id:regex((a|b)+)}',
        '/u/{id:regex(\\d{4})}',
      ]) {
        expect(() => {
          validateRoute(route);
        }).not.toThrow();
      }
    });

    it('should accept every built-in constraint with valid params', () => {
      for (const route of [
        '/u/{id:int}',
        '/u/{id:decimal}',
        '/u/{id:uuid}',
        '/u/{id:hex}',
        '/u/{id:min(1)}',
        '/u/{id:max(1)}',
        '/u/{id:range(1,2)}',
        '/u/{id:minlength(1)}',
        '/u/{id:maxlength(1)}',
        '/u/{id:length(1)}',
        '/u/{id:list(a|b)}',
        '/u/{id:regex(a)}',
      ]) {
        expect(() => {
          validateRoute(route);
        }).not.toThrow();
      }
    });

    it('should check the regex constraint under another scoped name', () => {
      expectInvalidConstraint(
        '/u/{id:re([)}',
        'Invalid regular expression: /^(?:[)$/: Unterminated character class.\n Route: /u/{id:re([)}',
        { constraints: { re: regex } },
      );
    });

    it('should not compile the pattern of a scoped constraint that replaces regex', () => {
      const lenient = createConstraint({
        parse: () => undefined,
        verify: () => undefined,
        toRegExp: () => '.+',
      });

      expect(() => {
        validateRoute('/u/{id:regex([)}', { constraints: { regex: lenient } });
      }).not.toThrow();
    });
  });

  describe('messages', () => {
    it('should not add a second period to a custom message that ends with one', () => {
      expectInvalidConstraint('/u/{id:dot}', 'Bad params.\n Route: /u/{id:dot}', {
        constraints: {
          dot: createConstraint({
            parse: () => undefined,
            verify: () => {
              throw new Error('Bad params.');
            },
            toRegExp: () => '.+',
          }),
        },
      });
    });

    it('should end a built-in message with a single period before the route', () => {
      expectInvalidConstraint(
        '/u/{id:range(a,b)}',
        "[Constraint] Constraint 'range' declared for 'id' expects numeric parameters. Received: 'a', 'b'.\n Route: /u/{id:range(a,b)}",
      );
    });
  });

  describe('what only match() checks', () => {
    it('should check a regex() pattern on its own, not inside the route regex', () => {
      expect(() => {
        validateRoute('/u/{id:regex((?<id>\\d+))}');
      }).not.toThrow();
      expect(() => match('/u/{id:regex((?<id>\\d+))}')).toThrow(SyntaxError);
    });
  });

  describe('constraints option', () => {
    const slug = createConstraint({
      parse: () => undefined,
      verify: (paramName, params) => {
        if (params) {
          throw new Error(`Constraint 'slug' on '${paramName}' takes no parameters`);
        }
      },
      toRegExp: () => '[a-z0-9-]+',
    });

    it('should resolve scoped constraints without registering them', () => {
      expect(() => {
        validateRoute('/articles/{id:slug}', { constraints: { slug } });
      }).not.toThrow();
      expect(() => {
        validateRoute('/articles/{id:slug}');
      }).toThrow('Unknown constraint type: "slug"');
    });

    it('should verify scoped constraint parameters', () => {
      expect(() => {
        validateRoute('/articles/{id:slug(x)}', { constraints: { slug } });
      }).toThrow("Constraint 'slug' on 'id' takes no parameters.\n Route: /articles/{id:slug(x)}");
    });

    it('should report invalid-constraint with the parameter name for custom verify errors', () => {
      try {
        validateRoute('/articles/{id:slug(x)}', { constraints: { slug } });
      } catch (error) {
        expect(error).toMatchObject({ code: 'invalid-constraint', param: 'id' });
      }

      expect.assertions(1);
    });
  });
});
