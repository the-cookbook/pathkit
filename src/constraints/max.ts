import { is } from '../utils/is';
import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const prepare = (params: string): ConstraintTest => {
  const maxValue = +params;

  return (value) => !is.nullish(value) && +value <= maxValue;
};

const max: ConstraintValidation = (paramName, value, params) => {
  max.verify(paramName, params);

  if (is.nullish(value) || Number.isNaN(+value)) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must be a number, instead got '${typeOf(value)}'`,
      'constraint-violation',
      paramName,
    );
  }

  if (!prepare(params)(value)) {
    const maxValue = +params;

    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" value must be no more than ${maxValue.toString()}, instead got '${String(value)}'`,
      'constraint-violation',
      paramName,
    );
  }
};

max.verify = (paramName, params) => {
  if (!params) {
    throw new PathKitError(
      `[Constraint] Constraint 'max' declared for '${paramName}' parameter requires a max value`,
      'invalid-constraint',
      paramName,
    );
  }

  if (!/^-?\d+$/.test(params)) {
    throw new PathKitError(
      `[Constraint] Constraint 'max' declared for '${paramName}' parameter requires an integer value`,
      'invalid-constraint',
      paramName,
    );
  }
};

max.toRegExp = () => {
  return '-?\\d+(?:\\.\\d+)?';
};

max.prepare = prepare;

export default max;
