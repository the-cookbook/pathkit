import { is } from '../utils/is';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const prepare = (params: string): ConstraintTest => {
  const maxLength = +params;

  return (value) => !is.nullish(value) && value.toString().length <= maxLength;
};

const maxlength: ConstraintValidation = (paramName, value, params) => {
  maxlength.verify(paramName, params);

  if (!prepare(params)(value)) {
    const maxLength = +params;

    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must have a max length of ${maxLength.toString()} chars, instead got '${String(value).length.toString()}'`,
      'constraint-violation',
      paramName,
    );
  }
};

maxlength.verify = (paramName, params) => {
  if (!params) {
    throw new PathKitError(
      `[Constraint] Constraint 'maxlength' declared for '${paramName}' parameter requires a max length value`,
      'invalid-constraint',
      paramName,
    );
  }

  if (!/^-?\d+$/.test(params)) {
    throw new PathKitError(
      `[Constraint] Constraint 'maxlength' declared for '${paramName}' parameter requires an integer value`,
      'invalid-constraint',
      paramName,
    );
  }

  if (+params <= 0) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" requires a value greater than or equal to 1`,
      'invalid-constraint',
      paramName,
    );
  }
};

// Brings no pattern, so the param keeps its own and never spans a delimiter.
maxlength.toRegExp = () => '';

maxlength.prepare = prepare;

export default maxlength;
