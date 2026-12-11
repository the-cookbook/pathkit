import patternTest from '../utils/pattern-test';
import { typeOf } from '../utils/type-of';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const prepare = (params: string): ConstraintTest => patternTest(`^${decimal.toRegExp(params)}$`);

const decimal: ConstraintValidation = (paramName, value, params) => {
  decimal.verify(paramName, params);

  if (!prepare(params)(value)) {
    throw new PathKitError(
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

decimal.prepare = prepare;

export default decimal;
