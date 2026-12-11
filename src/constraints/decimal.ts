import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import { isDecimal, plainDigitsError, readsAsNumber } from './numeric';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const decimal: ConstraintValidation = (paramName, value, params) => {
  decimal.verify(paramName, params);

  if (!isDecimal(value)) {
    throw readsAsNumber(value)
      ? plainDigitsError(paramName, value, false)
      : new PathKitError(
          `[Constraint] Parameter "${paramName}" must be a decimal number, instead got '${typeOf(value)}'`,
          'constraint-violation',
          paramName,
        );
  }
};

decimal.verify = (paramName, params) => {
  if (params.trim().length) {
    throw new PathKitError(
      `[Constraint] Constraint 'decimal' declared for '${paramName}' parameter does not require parameter(s), ` +
        `but got '(${params})'`,
      'invalid-constraint',
      paramName,
    );
  }
};

decimal.toRegExp = () => {
  return '-?\\d+(?:\\.\\d+)?';
};

decimal.prepare = (): ConstraintTest => isDecimal;

export default decimal;
