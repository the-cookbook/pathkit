import { is } from '../utils/is';
import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const isNumeric: ConstraintTest = (value) => !is.nullish(value) && !Number.isNaN(+value);

const int: ConstraintValidation = (paramName, value, params) => {
  int.verify(paramName, params);

  if (!isNumeric(value)) {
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

int.prepare = () => isNumeric;

export default int;
