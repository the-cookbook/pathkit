import escapeRegex from '../utils/escape-regex';
import { is } from '../utils/is';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const prepare = (params: string): ConstraintTest => {
  const options = params.split('|');

  return (value) => !is.nullish(value) && options.includes(String(value));
};

const list: ConstraintValidation = (paramName, value, params) => {
  list.verify(paramName, params);

  if (!prepare(params)(value)) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must be one of: ${params.split('|').join(', ')}, instead got '${String(value)}'`,
      'constraint-violation',
      paramName,
    );
  }
};

list.verify = (paramName, params) => {
  if (!params) {
    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" requires a list of allowed values`,
      'invalid-constraint',
      paramName,
    );
  }
};

list.toRegExp = (params) => {
  const options = params.split('|');

  for (let i = 0; i < options.length; i++) {
    options[i] = escapeRegex(options[i]!);
  }

  return `(?:${options.join('|')})`;
};

list.prepare = prepare;

export default list;
