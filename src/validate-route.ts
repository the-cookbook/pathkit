import tokenize from './tokenize';
import { PathKitError } from './errors';
import regex from './constraints/regex';
import type { ConstraintOptions, ConstraintValidation } from './contracts';
import { createConstraintResolver } from './utils/get-constraint';
import { isParameterToken } from './utils/segment-filters';

const validateRoute = (route: string, options: ConstraintOptions = {}): void => {
  const segments = tokenize(route);
  const resolveConstraint = createConstraintResolver(options.constraints);

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;

    if (!isParameterToken(segment)) {
      continue;
    }

    const { name, constraints } = segment;

    for (let j = 0; j < constraints.length; j++) {
      const constraint = constraints[j]!;
      const validator: ConstraintValidation | undefined = resolveConstraint(constraint.type);

      if (!validator) {
        throw new PathKitError(
          `[Constraint]: Unknown constraint type: "${constraint.type}" for route pattern "${route}"`,
          'unknown-constraint',
          name,
        );
      }

      try {
        validator.verify(name, constraint.params);

        if (validator === regex) {
          regex.prepare?.(constraint.params);
        }
      } catch (e) {
        if (e instanceof Error) {
          throw new PathKitError(
            `${e.message.endsWith('.') ? e.message : `${e.message}.`}\n Route: ${route}`,
            e instanceof PathKitError ? e.code : 'invalid-constraint',
            name,
          );
        }

        throw e;
      }
    }
  }
};

export default validateRoute;
