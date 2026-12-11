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
  it('should keep the Error name, message and prototype chain', () => {
    const error = new PathKitError('[Compile] boom', 'missing-param', 'id');

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(PathKitError);
    expect(error.name).toBe('Error');
    expect(error.message).toBe('[Compile] boom');
    expect(String(error)).toBe('Error: [Compile] boom');
    expect(error).toMatchObject({ code: 'missing-param', param: 'id' });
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
