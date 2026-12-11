import patternTest from '../utils/pattern-test';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const prepare = (params: string): ConstraintTest => patternTest(`^(?:${uuid.toRegExp(params)})$`);

const uuid: ConstraintValidation = (paramName, value, params) => {
  uuid.verify(paramName, params);

  if (!prepare(params)(value)) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" is not a valid UUID: '${String(value)}'`,
      'constraint-violation',
      paramName,
    );
  }
};

uuid.verify = (paramName, params) => {
  if (params) {
    throw new PathKitError(
      `[Constraint] Constraint 'uuid' declared for '${paramName}' parameter does not require parameter(s), ` +
        `but got '(${params})'`,
      'invalid-constraint',
      paramName,
    );
  }
};

uuid.toRegExp = () => {
  return '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
};

uuid.prepare = prepare;

export default uuid;
