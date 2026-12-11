import { PathKitError } from './errors';
import type { ConstraintResolver } from './utils/get-constraint';
import type {
  Constraint,
  ConstraintTest,
  ConstraintValidation,
  ParameterSegment,
} from './contracts';

interface PreparedConstraint extends Constraint {
  validator: ConstraintValidation;
  test: ConstraintTest | undefined;
}

interface PreparedSegment extends ParameterSegment {
  constraints: readonly PreparedConstraint[];
}

type UnknownConstraint = (paramName: string, type: string) => never;

const throwUnknownConstraint: UnknownConstraint = (paramName, type) => {
  throw new PathKitError(
    `[Constraint]: Unknown constraint type: ${type}`,
    'unknown-constraint',
    paramName,
  );
};

// Params can pass `verify` and still fail `prepare`, as an invalid regex does: the constraint then
// checks each value itself and reports the error there.
const prepareTest = (
  validator: ConstraintValidation,
  params: string,
): ConstraintTest | undefined => {
  try {
    return validator.prepare?.(params);
  } catch {
    return undefined;
  }
};

const prepareConstraint = (
  paramName: string,
  constraint: Constraint,
  resolveConstraint: ConstraintResolver,
  onUnknown: UnknownConstraint,
): PreparedConstraint => {
  const validator = resolveConstraint(constraint.type) ?? onUnknown(paramName, constraint.type);

  validator.verify(paramName, constraint.params);

  return { ...constraint, validator, test: prepareTest(validator, constraint.params) };
};

const prepareConstraints = (
  segment: ParameterSegment,
  resolveConstraint: ConstraintResolver,
  onUnknown: UnknownConstraint = throwUnknownConstraint,
): PreparedSegment => {
  const { name, constraints } = segment;

  if (!constraints.length) {
    return segment as PreparedSegment;
  }

  const prepared: PreparedConstraint[] = [];

  for (let i = 0; i < constraints.length; i++) {
    prepared.push(prepareConstraint(name, constraints[i]!, resolveConstraint, onUnknown));
  }

  return { ...segment, constraints: prepared };
};

// With `report` off, a value a prepared test rejects returns false instead of throwing the
// validator's error.
const validateConstraints = (
  paramName: string,
  value: string | number | boolean | undefined,
  constraints: readonly PreparedConstraint[],
  report = true,
): boolean => {
  for (let i = 0; i < constraints.length; i++) {
    const { params, validator, test } = constraints[i]!;

    if (test) {
      if (test(value)) {
        continue;
      }

      if (!report) {
        return false;
      }
    }

    validator(paramName, value, params);
  }

  return true;
};

export type { PreparedConstraint, PreparedSegment, UnknownConstraint };
export { prepareConstraints };
export default validateConstraints;
