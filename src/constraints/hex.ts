import { is } from '../utils/is';
import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const isHexText = (text: string): boolean => {
  if (!text.length) {
    return false;
  }

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const letter = code | 32;

    if ((code < 48 || code > 57) && (letter < 97 || letter > 102)) {
      return false;
    }
  }

  return true;
};

// Numbers are refused: `compile()` would print 255 as '255', which reads as 0x255 in hex.
const isHex: ConstraintTest = (value) =>
  (typeof value === 'string' || is.string(value)) && isHexText(value);

const hex: ConstraintValidation = (paramName, value, params) => {
  hex.verify(paramName, params);

  if (!isHex(value)) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must be a string of hexadecimal digits, ` +
        `instead got '${is.string(value) ? value : typeOf(value)}'`,
      'constraint-violation',
      paramName,
    );
  }
};

hex.verify = (paramName, params) => {
  if (params.trim().length) {
    throw new PathKitError(
      `[Constraint] Constraint 'hex' declared for '${paramName}' parameter does not require parameter(s), ` +
        `but got '(${params})'`,
      'invalid-constraint',
      paramName,
    );
  }
};

hex.toRegExp = () => '[0-9a-fA-F]+';

hex.prepare = () => isHex;

export default hex;
