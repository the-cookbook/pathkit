import hex from './hex';
import compile from '../compile';
import match from '../match';

describe('constraints/hex', () => {
  it.each(['0', 'ff', 'FF', 'aB3', '0123456789abcdefABCDEF', '00'])('should accept %j', (value) => {
    expect(() => {
      hex('hash', value, '');
    }).not.toThrow();
  });

  it('should accept a boxed string', () => {
    expect(() => {
      hex('hash', new String('ff') as unknown as string, '');
    }).not.toThrow();
  });

  it('should reject an empty boxed string', () => {
    expect(() => {
      hex('hash', new String('') as unknown as string, '');
    }).toThrow('Parameter "hash" must be a string of hexadecimal digits, instead got \'\'');
  });

  it.each(['', 'g', 'fg', '0x10', ' ff', 'ff ', '-1', '1.5', '\u0010', '\u0019', 'ｆｆ', '@', '`'])(
    'should reject the text %j',
    (value) => {
      expect(() => {
        hex('hash', value, '');
      }).toThrow(`Parameter "hash" must be a string of hexadecimal digits, instead got '${value}'`);
    },
  );

  it.each([
    [255, 'number'],
    [true, 'boolean'],
    [undefined, 'undefined'],
  ])('should reject %j, which is not a string', (value, type) => {
    expect(() => {
      hex('hash', value, '');
    }).toThrow(`must be a string of hexadecimal digits, instead got '${type}'`);
  });

  it('should not take params', () => {
    expect(() => {
      hex.verify('hash', '16');
    }).toThrow("Constraint 'hex' declared for 'hash' parameter does not require parameter(s)");
    expect(() => {
      hex.verify('hash', ' ');
    }).not.toThrow();
  });

  it('should match hex digits in either case', () => {
    const matcher = match('/tx/0x{hash:hex}');

    expect(matcher('/tx/0x1a2B')).toMatchObject({ match: true, params: { hash: '1a2B' } });
    expect(matcher('/tx/0x')).toEqual({ match: false, params: null });
    expect(matcher('/tx/0xzz')).toEqual({ match: false, params: null });
    expect(matcher('/tx/0x1a/2b')).toEqual({ match: false, params: null });
    expect(match('/c/{hash:hex}', { sensitive: true })('/c/FF')).toMatchObject({ match: true });
  });

  it('should agree in strict mode', () => {
    const matcher = match('/c/{hash:hex}', { strict: true });

    expect(matcher('/c/ff00AA')).toMatchObject({ match: true, params: { hash: 'ff00AA' } });
    expect(() => matcher('/c/0xff')).toThrow('must be a string of hexadecimal digits');
  });

  it('should build paths from strings only', () => {
    expect(compile('/tx/0x{hash:hex}')({ hash: '1a2b' })).toBe('/tx/0x1a2b');
    expect(() => compile<string>('/c/{hash:hex}')({ hash: 255 })).toThrow("instead got 'number'");
  });

  it('should take its length from other constraints', () => {
    const objectId = match('/o/{id:hex:length(24)}');

    expect(objectId('/o/507f1f77bcf86cd799439011')).toMatchObject({ match: true });
    expect(objectId('/o/507f1f77bcf86cd79943901')).toEqual({ match: false, params: null });
    expect(objectId('/o/507f1f77bcf86cd79943901g')).toEqual({ match: false, params: null });
    expect(match('/o/{id:length(24):hex}')('/o/507f1f77bcf86cd799439011')).toMatchObject({
      match: true,
    });

    const sha = match('/commits/{sha:hex:minlength(7):maxlength(40)}');

    expect(sha('/commits/9e86127')).toMatchObject({ match: true });
    expect(sha('/commits/9e8612')).toEqual({ match: false, params: null });
    expect(sha(`/commits/${'a'.repeat(41)}`)).toEqual({ match: false, params: null });
  });
});
