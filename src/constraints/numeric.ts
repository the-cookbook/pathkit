import { is } from '../utils/is';
import { PathKitError } from '../errors';

type Value = string | number | boolean | undefined;

// Accepts the text the numeric patterns match: `-?\d+`, plus `(?:\.\d+)?` for decimals.
const isNumberText = (text: string, integer: boolean): boolean => {
  const { length } = text;
  let digits = 0;
  let dot = integer;

  for (let i = text.charCodeAt(0) === 45 ? 1 : 0; i < length; i++) {
    const code = text.charCodeAt(i);

    if (code >= 48 && code <= 57) {
      digits++;
    } else if (code === 46 && !dot && digits) {
      dot = true;
      digits = 0;
    } else {
      return false;
    }
  }

  return digits > 0;
};

// Numbers print in exponent form from 1e21 on, and below 1e-6 apart from 0.
const isIntegerNumber = (value: number): boolean =>
  Number.isInteger(value) && Math.abs(value) < 1e21;

const isDecimalNumber = (value: number): boolean => {
  const size = Math.abs(value);

  return size < 1e21 && (size >= 1e-6 || size === 0);
};

/** Whether the value prints as an integer in plain digits, the only text `int` matches. */
const isInteger = (value: Value): boolean =>
  typeof value === 'string'
    ? isNumberText(value, true)
    : typeof value === 'number'
      ? isIntegerNumber(value)
      : isNumberText(String(value), true);

/** Whether the value prints as a number in plain digits, the only text `decimal`, `min`, `max` and `range` match. */
const isDecimal = (value: Value): boolean =>
  typeof value === 'string'
    ? isNumberText(value, false)
    : typeof value === 'number'
      ? isDecimalNumber(value)
      : isNumberText(String(value), false);

/** Whether `Number()` reads the value as a number, leaving out blank text and booleans. */
const readsAsNumber = (value: Value): boolean =>
  typeof value !== 'boolean' &&
  !is.nullish(value) &&
  String(value).trim() !== '' &&
  !Number.isNaN(+value);

const plainDigitsError = (paramName: string, value: Value, integer: boolean): PathKitError =>
  new PathKitError(
    `[Constraint] Parameter "${paramName}" must be ${integer ? 'an integer' : 'a number'} written as plain ` +
      `digits (like ${integer ? '42 or -7' : '42 or -1.5'}), instead got '${String(value)}'`,
    'constraint-violation',
    paramName,
  );

export { isDecimal, isInteger, plainDigitsError, readsAsNumber };
