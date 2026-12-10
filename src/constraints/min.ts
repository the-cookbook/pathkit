import { is } from '../utils/is';
import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import type { ConstraintValidation } from '../contracts';

const min: ConstraintValidation = (paramName, value, params) => {
  min.verify(paramName, params);

  if (is.nullish(value) || Number.isNaN(+value)) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must be a number, instead got '${typeOf(value)}'`,
      'constraint-violation',
      paramName,
    );
  }

  const minValue = +params;

  if (+value < minValue) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" value must be at least ${minValue.toString()}, instead got '${String(value)}'`,
      'constraint-violation',
      paramName,
    );
  }
};

min.verify = (paramName, params) => {
  if (!params) {
    throw new PathKitError(
      `[Constraint] Constraint 'min' declared for '${paramName}' requires a min value`,
      'invalid-constraint',
      paramName,
    );
  }

  if (!/^-?\d+$/.test(params)) {
    throw new PathKitError(
      `[Constraint] Constraint 'min' declared for '${paramName}' requires an integer value`,
      'invalid-constraint',
      paramName,
    );
  }
};

min.toRegExp = () => {
  return '-?\\d+(?:\\.\\d+)?';
};

export default min;
