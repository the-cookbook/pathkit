import { PathKitError } from './errors';
import { getRegisteredConstraint, type ConstraintResolver } from './utils/get-constraint';
import type {
  Constraint,
  ConstraintTest,
  ConstraintValidation,
  ParameterSegment,
} from './contracts';

interface PreparedConstraint extends Constraint {
  validator?: ConstraintValidation;
  test?: ConstraintTest;
}

const prepareConstraint = (
  paramName: string,
  constraint: Constraint,
  resolveConstraint: ConstraintResolver,
): PreparedConstraint => {
  const validator = resolveConstraint(constraint.type);

  if (!validator?.prepare) {
    return constraint;
  }

  try {
    validator.verify(paramName, constraint.params);

    return { ...constraint, validator, test: validator.prepare(constraint.params) };
  } catch {
    return constraint;
  }
};

const prepareConstraints = (
  segment: ParameterSegment,
  resolveConstraint: ConstraintResolver,
): ParameterSegment => {
  const { name, constraints } = segment;

  if (!constraints.length) {
    return segment;
  }

  const prepared: PreparedConstraint[] = [];

  for (let i = 0; i < constraints.length; i++) {
    prepared.push(prepareConstraint(name, constraints[i]!, resolveConstraint));
  }

  return { ...segment, constraints: prepared };
};

// A prepared test applies only while the resolver still returns the validator it came from. With
// `report` off, a value it rejects returns false instead of throwing the validator's error.
const validateConstraints = (
  paramName: string,
  value: string | number | boolean | undefined,
  constraints: readonly PreparedConstraint[],
  resolveConstraint: ConstraintResolver = getRegisteredConstraint,
  report = true,
): boolean => {
  for (let i = 0; i < constraints.length; i++) {
    const { type, params, validator, test } = constraints[i]!;
    const current = resolveConstraint(type);

    if (!current) {
      throw new PathKitError(
        `[Constraint]: Unknown constraint type: ${type}`,
        'unknown-constraint',
        paramName,
      );
    }

    if (test && current === validator) {
      if (test(value)) {
        continue;
      }

      if (!report) {
        return false;
      }
    }

    current(paramName, value, params);
  }

  return true;
};

export { prepareConstraints };
export default validateConstraints;
