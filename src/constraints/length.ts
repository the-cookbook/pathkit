import { is } from '../utils/is';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const prepare = (params: string): ConstraintTest => {
  const size = +params;

  return (value) => !is.nullish(value) && String(value).length === size;
};

const length: ConstraintValidation = (paramName, value, params) => {
  length.verify(paramName, params);

  if (!prepare(params)(value)) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must be exactly ${params} characters long, instead got '${String(value)}'`,
      'constraint-violation',
      paramName,
    );
  }
};

length.verify = (paramName, params) => {
  if (!/^\d+$/.test(params) || +params < 1) {
    throw new PathKitError(
      `[Constraint] Constraint 'length' declared for '${paramName}' parameter requires a whole number ` +
        `of at least 1, but got '(${params})'`,
      'invalid-constraint',
      paramName,
    );
  }
};

// Brings no pattern, so the param keeps the one from its other constraints or its own.
length.toRegExp = () => '';

length.prepare = prepare;

export default length;
