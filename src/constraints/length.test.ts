import length from './length';
import compile from '../compile';
import match from '../match';

describe('constraints/length', () => {
  it.each([
    ['abc', '3'],
    ['ação', '4'],
    [12345, '5'],
    [-1.5, '4'],
    [true, '4'],
  ])('should accept %j of length %s', (value, size) => {
    expect(() => {
      length('code', value, size);
    }).not.toThrow();
  });

  it.each([
    ['ab', '3'],
    ['abcd', '3'],
    ['', '1'],
    [undefined, '9'],
  ])('should reject %j for length %s', (value, size) => {
    expect(() => {
      length('code', value, size);
    }).toThrow(
      `Parameter "code" must be exactly ${size} characters long, instead got '${String(value)}'`,
    );
  });

  it.each(['', '0', '-1', '1.5', 'a', '3,4', '1e2'])('should reject the params %j', (params) => {
    expect(() => {
      length.verify('code', params);
    }).toThrow(
      `Constraint 'length' declared for 'code' parameter requires a whole number of at least 1, but got '(${params})'`,
    );
  });

  it('should bring no pattern of its own', () => {
    expect(length.toRegExp('3')).toBe('');
  });

  it('should keep a param within one segment', () => {
    const matcher = match('/c/{code:length(3)}');

    expect(matcher('/c/abc')).toMatchObject({ match: true, params: { code: 'abc' } });
    expect(matcher('/c/ab')).toEqual({ match: false, params: null });
    expect(matcher('/c/a/b')).toEqual({ match: false, params: null });
    expect(() => match('/c/{code:length(3)}', { strict: true })('/c/ab')).toThrow(
      'must be exactly 3 characters long',
    );
  });

  it('should build paths of the exact length', () => {
    const toCode = compile('/c/{code:length(3)}');

    expect(toCode({ code: 'abc' })).toBe('/c/abc');
    expect(toCode({ code: 123 })).toBe('/c/123');
    expect(() => toCode({ code: 'ab' })).toThrow('must be exactly 3 characters long');
  });
});
