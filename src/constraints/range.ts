import { is } from '../utils/is';
import { PathKitError } from '../errors';
import type { ConstraintTest, ConstraintValidation } from '../contracts';

const parseRange = (params: string): [number, number] => {
  const comma = params.indexOf(',');

  return [Number(params.slice(0, comma)), Number(params.slice(comma + 1))];
};

const prepare = (params: string): ConstraintTest => {
  const [min, max] = parseRange(params);

  return (value) => {
    const number = Number(value);

    return !is.nullish(value) && number >= min && number <= max;
  };
};

const range: ConstraintValidation = (paramName, value, params) => {
  range.verify(paramName, params);

  const receivedValue = String(value);

  if (is.nullish(value) || Number.isNaN(Number(value))) {
    throw new PathKitError(
      `[Constraint] Parameter '${paramName}' expects numeric value, instead got '${receivedValue}'.`,
      'constraint-violation',
      paramName,
    );
  }

  if (!prepare(params)(value)) {
    const [min, max] = parseRange(params);

    throw new PathKitError(
      `[Constraint] Parameter "${paramName}" must be a number between ${String(min)} and ${String(
        max,
      )}, instead received "${receivedValue}"`,
      'constraint-violation',
      paramName,
    );
  }
};

range.verify = (paramName, params) => {
  const interval = params.split(',');

  if (interval.length !== 2) {
    throw new PathKitError(
      `[Constraint] Constraint 'range' declared for '${paramName}' parameter` +
        ` expects expected 2 parameters, received ${!params.length ? '0' : String(interval.length)}`,
      'invalid-constraint',
      paramName,
    );
  }

  const invalidParams: string[] = [];

  for (let i = 0; i < interval.length; i++) {
    const bound = interval[i]!;

    if (Number.isNaN(Number(bound))) {
      invalidParams.push(`'${bound}'`);
    }
  }

  if (!invalidParams.length) {
    return;
  }

  throw new PathKitError(
    `[Constraint] Constraint 'range' declared for '${paramName}' expects numeric parameters.` +
      ` Received: ${invalidParams.join(', ')}.`,
    'invalid-constraint',
    paramName,
  );
};

range.toRegExp = () => {
  return '\\d+(?:\\.\\d+)?';
};

range.prepare = prepare;

export default range;
