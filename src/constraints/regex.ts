import patternTest from '../utils/pattern-test';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const prepare = (params: string): ConstraintTest => {
  const test = patternTest(`^(?:${regex.toRegExp(params)})$`);

  return params.trim() ? test : () => false;
};

const regex: ConstraintValidation = (paramName, value, params) => {
  regex.verify(paramName, params);

  if (!prepare(params)(value)) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" failed to match the regular expression ${params}'`,
      'constraint-violation',
      paramName,
    );
  }
};

regex.verify = (paramName, params) => {
  if (!params) {
    throw new PathKitError(
      `[Constraint] Constraint 'regex' declared for '${paramName}' expects a regular expression parameter.`,
      'invalid-constraint',
      paramName,
    );
  }
};

regex.toRegExp = (params) => {
  let sanitized = params;

  if (params.startsWith('^')) {
    sanitized = sanitized.substring(1);
  }

  if (params.endsWith('$') && !params.endsWith('\\$')) {
    sanitized = sanitized.slice(0, -1);
  }

  return sanitized;
};

regex.prepare = prepare;

export default regex;
