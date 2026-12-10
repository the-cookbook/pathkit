import tokenize from './tokenize';
import validateConstraints from './validate-constraints';
import { PathKitError } from './errors';
import { createConstraintResolver } from './utils/get-constraint';
import { isLiteralToken, isParameterToken } from './utils/segment-filters';
import { is } from './utils/is';
import { typeOf } from './utils/type-of';
import escapeRegex from './utils/escape-regex';
import type { ConstraintOptions, TypeOrArray } from './contracts';

interface CompileOptions {
  delimiter?: string;
  prune?: 'all' | 'trailing' | 'duplication' | false;
}

type EncodeParam = (value: string) => string;

interface EncodeOptions {
  encode?: boolean | EncodeParam;
}

type CompileParamValue = TypeOrArray<string | number | boolean>;

type CompileMethod = (
  route: string,
  options?: CompileOptions & EncodeOptions & ConstraintOptions,
) => (params?: Record<string, CompileParamValue | undefined | null>) => string;

const defaultOptions: Required<CompileOptions & EncodeOptions> = {
  delimiter: '/',
  prune: 'all',
  encode: false,
};

const buildPruneRegex = (delimiter: string, prune: Exclude<CompileOptions['prune'], false>) => {
  const escapedDelimiter = escapeRegex(delimiter);

  const behaviour: Exclude<CompileOptions['prune'], 'all'>[] =
    prune === 'all' ? ['trailing', 'duplication'] : [prune];

  const pattern: string[] = [];

  if (behaviour.includes('duplication')) {
    pattern.push(`${escapedDelimiter}(?=${escapedDelimiter})`);
  }

  if (behaviour.includes('trailing')) {
    pattern.push(`(?<!^)${escapedDelimiter}$`);
  }

  return new RegExp(pattern.join('|'), 'g');
};

const encodeParamValue = (
  rawValue: CompileParamValue | undefined | null,
  joinedValue: string | number | boolean,
  wildcard: boolean,
  delimiter: string,
  encodeValue: EncodeParam,
): string => {
  if (!wildcard) {
    return encodeValue(String(joinedValue));
  }

  const parts = is.array(rawValue) ? rawValue : String(rawValue).split(delimiter);

  return parts.map((part) => encodeValue(String(part))).join(delimiter);
};

const compile: CompileMethod = (route, options = {}) => {
  const { delimiter, prune, encode, constraints } = { ...defaultOptions, ...options };
  const segments = tokenize(route);
  const pruneRegex = prune ? buildPruneRegex(delimiter, prune) : undefined;
  const encodeValue = encode === true ? encodeURIComponent : encode || undefined;
  const resolveConstraint = createConstraintResolver(constraints);

  return (params = {}) => {
    let compiledRoute = '';

    for (const segment of segments) {
      if (isParameterToken(segment)) {
        const paramName = segment.name;
        const rawParamValue = params[paramName];

        const paramValue = is.array(rawParamValue) ? rawParamValue.join(delimiter) : rawParamValue;

        if (is.nullish(paramValue) || (paramValue === '' && !segment.optional)) {
          if (segment.optional) {
            continue;
          }

          throw new PathKitError(
            `[Compile] Missing required parameter: ${paramName}`,
            'missing-param',
            paramName,
          );
        }

        if (!is.string(paramValue) && !is.number(paramValue) && !is.bool(paramValue)) {
          throw new PathKitError(
            `[Compile] Parameter '${paramName}' value must be a string, number or boolean,` +
              ` instead received: '${String(paramValue)}' (${typeOf(paramValue)}).`,
            'invalid-param',
            paramName,
          );
        }

        if (segment.constraints.length) {
          validateConstraints(paramName, paramValue, segment.constraints, resolveConstraint);
        }

        compiledRoute += encodeValue
          ? encodeParamValue(rawParamValue, paramValue, segment.wildcard, delimiter, encodeValue)
          : String(paramValue);

        continue;
      }

      if (isLiteralToken(segment)) {
        const { value } = segment;

        if (!value) {
          continue;
        }

        compiledRoute += value;
      }
    }

    if (pruneRegex) {
      compiledRoute = compiledRoute.replace(pruneRegex, '');
    }

    return compiledRoute;
  };
};

export type { CompileOptions, EncodeOptions, EncodeParam };
export default compile;
