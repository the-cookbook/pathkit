import { is } from '../utils/is';
import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

// Accepts the text `toRegExp` matches, so every path `compile()` builds is one `match()` accepts. An
// empty value reaches constraints only for an optional param, which `compile()` then leaves out.
const isIntegerText = (text: string): boolean => {
  for (let i = text.length > 1 && text.charCodeAt(0) === 45 ? 1 : 0; i < text.length; i++) {
    const code = text.charCodeAt(i);

    if (code < 48 || code > 57) {
      return false;
    }
  }

  return true;
};

// From 1e21 on, numbers print in exponent form. Other values, boxed primitives included, are checked
// by their text.
const isInteger: ConstraintTest = (value) =>
  typeof value === 'string'
    ? isIntegerText(value)
    : typeof value === 'number'
      ? Number.isInteger(value) && Math.abs(value) < 1e21
      : isIntegerText(String(value));

const int: ConstraintValidation = (paramName, value, params) => {
  int.verify(paramName, params);

  if (isInteger(value)) {
    return;
  }

  const numeric = typeof value !== 'boolean' && !is.nullish(value) && !Number.isNaN(+value);

  throw new PathKitError(
    `[Constraint] Parameter "${paramName}" must be ${numeric ? 'an integer' : 'a number'}, ` +
      `instead got '${numeric ? String(value) : typeOf(value)}'`,
    'constraint-violation',
    paramName,
  );
};

int.verify = (paramName, params) => {
  if (params.trim().length) {
    throw new PathKitError(
      `[Constraint] Constraint 'int' declared for '${paramName}' parameter does not require parameter(s), ` +
        `but got '(${params})'`,
      'invalid-constraint',
      paramName,
    );
  }
};

int.toRegExp = () => {
  return '-?\\d+';
};

int.prepare = () => isInteger;

export default int;
