import { is } from '../utils/is';
import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import type { ConstraintValidation } from '../contracts';

const int: ConstraintValidation = (paramName, value, params) => {
  int.verify(paramName, params);

  if (is.nullish(value) || Number.isNaN(+value)) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must be a number, instead got '${typeOf(value)}'`,
      'constraint-violation',
      paramName,
    );
  }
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

export default int;
