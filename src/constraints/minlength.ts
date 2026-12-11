import { is } from '../utils/is';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const prepare = (params: string): ConstraintTest => {
  const minLength = +params;

  return (value) => !is.nullish(value) && value.toString().length >= minLength;
};

const minlength: ConstraintValidation = (paramName, value, params) => {
  minlength.verify(paramName, params);

  if (!prepare(params)(value)) {
    const minLength = +params;

    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must have a min length of ${minLength.toString()} chars, instead got '${String(value).length.toString()}'`,
      'constraint-violation',
      paramName,
    );
  }
};

minlength.verify = (paramName, params) => {
  if (!params) {
    throw new PathKitError(
      `[Constraint] Constraint 'minlength' declared for '${paramName}' parameter requires a min length value`,
      'invalid-constraint',
      paramName,
    );
  }

  if (!/^-?\d+$/.test(params)) {
    throw new PathKitError(
      `[Constraint] Constraint 'minlength' declared for '${paramName}' parameter requires an integer value`,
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
minlength.toRegExp = () => '';

minlength.prepare = prepare;

export default minlength;
