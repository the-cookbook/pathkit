import range from './range';
import compile from '../compile';
import match from '../match';

describe('constraints/range', () => {
  it('should return throw when there is no parameters declared', () => {
    expect(() => {
      range('page', 'foo', '');
    }).toThrow(/'range' declared for 'page' parameter expects expected 2 parameters, received 0/i);
  });

  it('should return throw when value is NaN', () => {
    expect(() => {
      range('page', 'foo', '1,3');
    }).toThrow(/'page' expects numeric value, instead got 'foo'/i);
  });

  it('should return throw when params contains NaN', () => {
    expect(() => {
      range('page', 'foo', '1,a');
    }).toThrow(/'range' declared for 'page' expects numeric parameters. Received: 'a'/i);
  });

  it('should return throw when params have more or less than 2 items', () => {
    expect(() => {
      range('page', '1', '1');
    }).toThrow(/'range' declared for 'page' parameter expects expected 2 parameters, received 1/i);
    expect(() => {
      range('page', '1', '1,2,3');
    }).toThrow(/'range' declared for 'page' parameter expects expected 2 parameters, received 3/i);
  });

  it('should read each bound with Number()', () => {
    expect(compile('/p/{n:range(,100)}')({ n: 0 })).toBe('/p/0');
    expect(() => compile('/p/{n:range(,100)}')({ n: -1 })).toThrow(
      'must be a number between 0 and 100',
    );
    expect(compile('/p/{n:range(0.5,2.5)}')({ n: 0.5 })).toBe('/p/0.5');
    expect(match('/p/{n:range(0.5,2.5)}')('/p/2.5')).toEqual({
      match: true,
      path: '/p/2.5',
      params: { n: '2.5' },
    });
    expect(compile('/p/{n:range(0x10,1e3)}')({ n: 16 })).toBe('/p/16');
    expect(() => compile('/p/{n:range(0x10,1e3)}')({ n: 15 })).toThrow(
      'must be a number between 16 and 1000',
    );
  });

  it('should never match a range whose min is greater than its max', () => {
    expect(match('/p/{n:range(100,1)}')('/p/50')).toEqual({ match: false, params: null });
    expect(() => compile('/p/{n:range(100,1)}')({ n: 50 })).toThrow(
      'must be a number between 100 and 1',
    );
  });

  it('should match range accordingly', () => {
    expect(() => {
      range('page', '1', '1,2');
    }).not.toThrow();
    expect(new RegExp(range.toRegExp('1,2'), 'g').exec('1')?.[0]).toEqual('1');

    expect(() => {
      range('page', '2', '1,2');
    }).not.toThrow();
    expect(new RegExp(range.toRegExp('1,2'), 'g').exec('2')?.[0]).toEqual('2');

    expect(() => {
      range('page', '2', '1,3');
    }).not.toThrow();
    expect(new RegExp(range.toRegExp('1,3'), 'g').exec('2')?.[0]).toEqual('2');

    // ensure decimal support
    expect(() => {
      range('page', '2.5', '1,3');
    }).not.toThrow();
    expect(new RegExp(range.toRegExp('1,3'), 'g').exec('2.5')?.[0]).toEqual('2.5');

    expect(() => {
      range('page', '0', '1,3');
    }).toThrow(/"page" must be a number between 1 and 3, instead received "0"/i);

    expect(() => {
      range('page', '4', '1,3');
    }).toThrow(/"page" must be a number between 1 and 3, instead received "4"/i);
  });

  describe('toRegExp()', () => {
    it('should mount RegExp string correct', () => {
      // @ts-expect-error: type error expect for test assertion
      expect(range.toRegExp()).toEqual('-?\\d+(?:\\.\\d+)?');
      expect(range.toRegExp('')).toEqual('-?\\d+(?:\\.\\d+)?');
    });

    it('should match negative values', () => {
      const matcher = match('/t/{n:range(-5,5)}');

      expect(matcher('/t/-3')).toMatchObject({ match: true, params: { n: '-3' } });
      expect(matcher('/t/-5')).toMatchObject({ match: true, params: { n: '-5' } });
      expect(matcher('/t/-6')).toEqual({ match: false, params: null });
      expect(match('/t/{n:range(1,5)}')('/t/-3')).toEqual({ match: false, params: null });
      expect(compile('/t/{n:range(-5,5)}')({ n: -3 })).toBe('/t/-3');
    });
  });

  describe('number form', () => {
    it.each(['0x10', '1e3', ' 3', '+3', '3.', '.5', 'Infinity', 1e21, 1e-7, Infinity])(
      'should reject %j, which is not written as plain digits',
      (value) => {
        expect(() => {
          range('page', value, '-5,5');
        }).toThrow(
          `Parameter "page" must be a number written as plain digits (like 42 or -1.5), instead got '${String(value)}'`,
        );
      },
    );

    it.each(['abc', '', ' ', '-', '1_000', true, undefined])(
      'should reject %j, which is not a number',
      (value) => {
        expect(() => {
          range('page', value, '-5,5');
        }).toThrow(/'page' expects numeric value, instead got '(abc| |-|1_000|true|undefined)?'/);
      },
    );

    it.each(['-5', '-4.5', '0', '01', '5', -0, 2.5, '-0.000001'])('should accept %j', (value) => {
      expect(() => {
        range('page', value, '-5,5');
      }).not.toThrow();
    });
  });
});
