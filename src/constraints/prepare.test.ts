import {
  decimal,
  hex,
  int,
  length,
  list,
  max,
  maxlength,
  min,
  minlength,
  range,
  regex,
  uuid,
} from '.';
import type { ConstraintValidation } from '../contracts';

const cases: [string, ConstraintValidation, string[]][] = [
  ['int', int, ['', ' ']],
  ['decimal', decimal, ['']],
  ['min', min, ['1', '-5', '0']],
  ['max', max, ['10', '-5', '0']],
  ['minlength', minlength, ['1', '3']],
  ['maxlength', maxlength, ['1', '5']],
  ['uuid', uuid, ['']],
  ['hex', hex, ['']],
  ['length', length, ['1', '3', '24']],
  ['list', list, ['home|dashboard', 'a', 'a|', '|']],
  ['range', range, ['1,100', '-5,5', ',5', '1.5,2', ' 1 , 3 ']],
  ['regex', regex, ['^\\d{3}$', '[a-z]+', '(a|b)c', '.*', ' ', 'a$', '^$']],
];

const values: (string | number | boolean | undefined)[] = [
  undefined,
  '',
  ' ',
  '0',
  '-0',
  '1',
  '-1',
  '-6',
  '1.5',
  '01',
  '1e3',
  '0x10',
  '0b11',
  '+5',
  ' 42',
  '5.',
  '.5',
  '1.0',
  '-',
  '--1',
  '1-',
  '1_000',
  'ff',
  'FF',
  '0xff',
  '\u0010',
  'Infinity',
  '-Infinity',
  'NaN',
  '100',
  '101',
  '123',
  '1234',
  'a',
  'ab',
  'ac',
  'abc',
  'abcdef',
  'home',
  'HOME',
  'dashboard',
  '|',
  'b c',
  '550e8400-e29b-41d4-a716-446655440000',
  '550E8400-E29B-41D4-A716-446655440000',
  0,
  1,
  -1,
  1.5,
  100,
  101,
  Infinity,
  -Infinity,
  NaN,
  -0,
  1e21,
  1e-7,
  0.000001,
  255,
  true,
  false,
];

const passes = (validate: () => void): boolean => {
  try {
    validate();

    return true;
  } catch {
    return false;
  }
};

describe('constraint prepare()', () => {
  it.each(cases)('should agree with %s for every value', (_, constraint, paramsList) => {
    for (const params of paramsList) {
      constraint.verify('id', params);

      const test = constraint.prepare?.(params);

      expect(test).toBeTypeOf('function');

      for (const value of values) {
        expect(test?.(value), `${params} / ${String(value)}`).toBe(
          passes(() => {
            constraint('id', value, params);
          }),
        );
      }
    }
  });
});
