import { is } from '../utils/is';
import { PathKitError } from '../errors';
import type { ConstraintValidation } from '../contracts';

const minlength: ConstraintValidation = (paramName, value, params) => {
  minlength.verify(paramName, params);

  const minLength = +params;

  if (is.nullish(value) || value.toString().length < minLength) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must have min legth of ${minLength.toString()} chars, instead got '${String(value).length.toString()}'`,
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
      `[Constraint] Parameter "${paramName}" requires a value greather or equal to 1`,
      'invalid-constraint',
      paramName,
    );
  }
};

minlength.toRegExp = () => {
  return '.*';
};

export default minlength;
