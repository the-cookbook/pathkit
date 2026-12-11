import { PathKitError } from './errors';
import { getConstraint } from './constraints/registry';
import compile from './compile';
import match from './match';
import tokenize from './tokenize';
import validateRoute from './validate-route';

const capture = (fn: () => unknown): unknown => {
  try {
    fn();
  } catch (error) {
    return error;
  }

  throw new Error('Expected function to throw.');
};

const constraint = (name: string) => {
  const validation = getConstraint(name);

  if (!validation) {
    throw new Error(`Missing built-in constraint ${name}.`);
  }

  return validation;
};

describe('PathKitError', () => {
  it('should keep the message and prototype chain', () => {
    const error = new PathKitError('[Compile] boom', 'missing-param', 'id');

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(PathKitError);
    expect(error.message).toBe('[Compile] boom');
    expect(error).toMatchObject({ code: 'missing-param', param: 'id' });
  });

  it('should be named PathKitError in its name, string and stack', () => {
    const error = new PathKitError('[Compile] boom', 'missing-param', 'id');

    expect(error.name).toBe('PathKitError');
    expect(String(error)).toBe('PathKitError: [Compile] boom');
    expect(error.stack?.startsWith('PathKitError: [Compile] boom\n')).toBe(true);
  });

  it('should keep name off the instance, like other errors', () => {
    const error = new PathKitError('boom', 'missing-param');

    expect(Object.hasOwn(error, 'name')).toBe(false);
    expect(Object.keys(error)).toEqual(['code', 'param']);
    expect(JSON.stringify(error)).toBe('{"code":"missing-param"}');
  });

  it('should let an instance change its name', () => {
    const error = new PathKitError('boom', 'missing-param');

    error.name = 'Custom';

    expect(String(error)).toBe('Custom: boom');
    expect(PathKitError.prototype.name).toBe('PathKitError');
  });

  it('should leave param undefined when not provided', () => {
    expect(new PathKitError('x', 'invalid-pattern').param).toBeUndefined();
  });

  it.each([
    ['empty pattern parameter', () => tokenize('/{:hello}')],
    ['unterminated escape', () => tokenize('/hello\\')],
  ])('should report invalid-pattern for %s', (_, fn) => {
    expect(capture(fn)).toMatchObject({ code: 'invalid-pattern', param: undefined });
  });

  it.each([
    // @ts-expect-error: tests the runtime error for input the types reject
    ['compile', 'missing-param', () => compile('/{id}')({})],
    ['compile', 'invalid-param', () => compile('/{id}')({ id: {} as never })],
    // @ts-expect-error: tests the runtime error for input the types reject
    ['compile', 'constraint-violation', () => compile('/{id:int}')({ id: 'abc' })],
    ['compile', 'invalid-constraint', () => compile('/{id:int(5)}')({ id: 1 })],
    ['compile', 'unknown-constraint', () => compile('/{id:nope}')({ id: 1 })],
    ['match', 'unknown-constraint', () => match('/{id:nope}', { strict: true })],
    ['match', 'constraint-violation', () => match('/{id:int}', { strict: true })('/abc')],
    [
      'validateRoute',
      'unknown-constraint',
      () => {
        validateRoute('/{id:nope}');
      },
    ],
    [
      'validateRoute',
      'invalid-constraint',
      () => {
        validateRoute('/{id:int(5)}');
      },
    ],
  ] as const)('%s should report %s', (_, code, fn) => {
    const error = capture(fn);

    expect(error).toBeInstanceOf(PathKitError);
    expect(error).toMatchObject({ code, param: 'id' });
  });

  it.each([
    ['int', '', 'abc'],
    ['decimal', '', 'abc'],
    ['min', '5', 1],
    ['max', '5', 10],
    ['minlength', '3', 'a'],
    ['maxlength', '1', 'abc'],
    ['range', '1,5', 9],
    ['regex', '^a$', 'b'],
    ['list', 'a|b', 'c'],
    ['uuid', '', 'not-a-uuid'],
  ])('should report constraint-violation for %s values', (name, params, value) => {
    expect(
      capture(() => {
        constraint(name)('p', value, params);
      }),
    ).toMatchObject({
      code: 'constraint-violation',
      param: 'p',
    });
  });

  it.each([
    ['regex', '^a$', 'b', 'failed to match the regular expression ^a$'],
    ['minlength', '3', 'a', "must have a min length of 3 chars, instead got '1'"],
    ['maxlength', '1', 'abc', "must have a max length of 1 chars, instead got '3'"],
  ])('should spell the %s message', (name, params, value, message) => {
    expect(
      capture(() => {
        constraint(name)('p', value, params);
      }),
    ).toMatchObject({
      message: `[Constraint] Parameter "p" ${message}`,
    });
  });

  it.each(['minlength', 'maxlength'])('should spell the %s parameter message', (name) => {
    expect(
      capture(() => {
        constraint(name).verify('p', '0');
      }),
    ).toMatchObject({
      message: '[Constraint] Parameter "p" requires a value greater than or equal to 1',
    });
  });

  it.each([
    ['int', 'x'],
    ['decimal', 'x'],
    ['min', ''],
    ['max', ''],
    ['minlength', ''],
    ['maxlength', ''],
    ['range', ''],
    ['regex', ''],
    ['list', ''],
    ['uuid', 'x'],
  ])('should report invalid-constraint for %s parameters', (name, params) => {
    expect(
      capture(() => {
        constraint(name).verify('p', params);
      }),
    ).toMatchObject({
      code: 'invalid-constraint',
      param: 'p',
    });
  });

  it.each([
    ['compile', () => compile('/u/{id:range(a,b)?}')],
    ['match', () => match('/u/{id:range(a,b)?}')],
    ['strict match', () => match('/u/{id:range(a,b)?}', { strict: true })],
  ])('should report invalid-constraint when %s creates the route', (_, create) => {
    expect(capture(create)).toMatchObject({ code: 'invalid-constraint', param: 'id' });
  });

  it.each([
    ['compile', () => compile('/u/{id:unknown?}')],
    ['match', () => match('/u/{id:unknown?}')],
  ])('should report unknown-constraint when %s creates the route', (_, create) => {
    expect(capture(create)).toMatchObject({ code: 'unknown-constraint', param: 'id' });
  });
});
