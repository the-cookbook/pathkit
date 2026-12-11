import minlength from './minlength';
import match from '../match';

describe('constraints/minlength', () => {
  describe('validation', () => {
    it.each([
      ['2', 'f'],
      ['3', 'fo'],
    ])('should throw when min length does not match', (minLength, value) => {
      expect(() => {
        minlength('page', value, minLength);
      }).toThrow();
    });

    it.each([
      ['2', 'fo'],
      ['2', 'foo'],
      ['2', 'foo-bar'],
    ])('should not throw when min length are in range', (minLength, value) => {
      expect(() => {
        minlength('page', value, minLength);
      }).not.toThrow();
    });
  });

  describe('verify()', () => {
    it('should throw when no constraint value is provided', () => {
      expect(() => {
        minlength.verify('page', '');
      }).toThrow(/requires a min length value/);
    });

    it('should throw when non-number or decimal constraint value is provided', () => {
      expect(() => {
        minlength.verify('page', 'a');
      }).toThrow(/requires an integer value/);
      expect(() => {
        minlength.verify('page', '1.1');
      }).toThrow(/requires an integer value/);
    });

    it('should throw when zero or negative number constraint value is provided', () => {
      expect(() => {
        minlength.verify('page', '0');
      }).toThrow(/requires a value greater than or equal to 1/);
      expect(() => {
        minlength.verify('page', '-1');
      }).toThrow(/requires a value greater than or equal to 1/);
    });
  });

  describe('toRegExp()', () => {
    it('should bring no pattern of its own', () => {
      expect(minlength.toRegExp('3')).toBe('');
    });

    it('should keep a param within one segment', () => {
      const matcher = match('/u/{name:minlength(1)}/edit');

      expect(matcher('/u/ab/cd/edit')).toEqual({ match: false, params: null });
      expect(matcher('/u/abc/edit')).toMatchObject({ match: true, params: { name: 'abc' } });
      expect(match('/f/{*path:minlength(1)}')('/f/a/b')).toMatchObject({
        match: true,
        params: { path: 'a/b' },
      });
    });

    const values = [
      // numbers
      '-1',
      '-1.5',
      '0',
      '1',
      '99',
      '0.1',
      '1.0',
      '12.34',

      // latin / accents
      'foo',
      'foo-bar',
      'fußball',
      'águia',
      'ação',
      'crème brûlée',
      'niño',
      'São Paulo',
      'München',

      // non-latin scripts
      '你好',
      'こんにちは',
      '안녕하세요',
      'Привет',
      'مرحبا',
      'שלום',
      'हिन्दी',
      'বাংলা',
      'ไทย',

      // symbols / punctuation / spacing
      '!@#$%^&*()',
      '[]{}<>',
      'foo_bar',
      'foo.bar',
      'foo/bar',
      'foo\\bar',
      'foo:bar',
      'foo;bar',
      'foo,bar',
      'foo bar',
      ' leading',
      'trailing ',
      'multiple   spaces',

      // unicode edge cases
      '👋',
      '🚀🔥',
      'café',
      'cafe\u0301', // same visual result as café, but using combining mark
      '中文-English-123',
      'العربية-123',
      '👨‍👩‍👧‍👦', // zero-width-joiner sequence

      // line breaks / tabs
      'foo\nbar',
      'foo\r\nbar',
      'foo\tbar',
    ];

    it.each(values.filter((value) => !value.includes('/')))(
      'should match any single-segment value "%s"',
      (value) => {
        expect(match('/u/{v:minlength(1)}')(`/u/${value}`)).toMatchObject({
          match: true,
          params: { v: value },
        });
      },
    );

    it('should not match a value that spans a delimiter', () => {
      expect(match('/u/{v:minlength(1)}')('/u/foo/bar')).toEqual({ match: false, params: null });
    });
  });
});
