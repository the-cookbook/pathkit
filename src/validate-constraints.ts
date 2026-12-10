import { PathKitError } from './errors';
import { getRegisteredConstraint, type ConstraintResolver } from './utils/get-constraint';
import type { Constraint } from './contracts';

const validateConstraints = (
  paramName: string,
  value: string | number | boolean | undefined,
  constraints: readonly Constraint[],
  resolveConstraint: ConstraintResolver = getRegisteredConstraint,
): void => {
  for (const constraint of constraints) {
    const validator = resolveConstraint(constraint.type);

    if (!validator) {
      throw new PathKitError(
        `[Constraint]: Unknown constraint type: ${constraint.type}`,
        'unknown-constraint',
        paramName,
      );
    }

    validator(paramName, value, constraint.params);
  }
};

export default validateConstraints;
