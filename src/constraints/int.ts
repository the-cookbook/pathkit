import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import { isInteger, plainDigitsError, readsAsNumber } from './numeric';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const int: ConstraintValidation = (paramName, value, params) => {
  int.verify(paramName, params);

  if (!isInteger(value)) {
    throw readsAsNumber(value)
      ? plainDigitsError(paramName, value, true)
      : new PathKitError(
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

int.prepare = (): ConstraintTest => isInteger;

export default int;
