import tokenize from './tokenize';
import validateConstraints, {
  prepareConstraints,
  type PreparedSegment,
} from './validate-constraints';
import { PathKitError } from './errors';
import { createConstraintResolver } from './utils/get-constraint';
import { isParameterToken } from './utils/segment-filters';
import { is } from './utils/is';
import { typeOf } from './utils/type-of';
import escapeRegex from './utils/escape-regex';
import type { ConstraintOptions, TypeOrArray } from './contracts';
import type { BuildPath, ScopedConstraints, ValidRoute } from './route-params';

interface CompileOptions {
  delimiter?: string;
  prune?: 'all' | 'trailing' | 'duplication' | false;
}

type EncodeParam = (value: string) => string;

interface EncodeOptions {
  encode?: boolean | EncodeParam;
}

type CompileParamValue = TypeOrArray<string | number | boolean>;

type CompileParams = Record<string, CompileParamValue | undefined | null>;

type CompileMethod = <Route extends string, Scoped extends string = never>(
  route: ValidRoute<Route>,
  options?: CompileOptions & EncodeOptions & ScopedConstraints<Scoped>,
) => BuildPath<Route, Scoped>;

const defaultOptions: Required<CompileOptions & EncodeOptions> = {
  delimiter: '/',
  prune: 'all',
  encode: false,
};

const buildPruneRegex = (delimiter: string, duplication: boolean, trailing: boolean): RegExp => {
  const escapedDelimiter = escapeRegex(delimiter);
  const pattern: string[] = [];

  if (duplication) {
    pattern.push(`${escapedDelimiter}(?=${escapedDelimiter})`);
  }

  if (trailing) {
    pattern.push(`(?<!^)${escapedDelimiter}$`);
  }

  return new RegExp(pattern.join('|'), 'g');
};

// A grouped repeat runs in V8's regex engine instead of its literal string search, which restarts at
// every delimiter and is several times slower on long text (measured).
const createDoubledTest = (delimiter: string) => {
  let doubled: RegExp | undefined;

  return (text: string): boolean =>
    (doubled ??= new RegExp(`(?:${escapeRegex(delimiter)}){2}`)).test(text);
};

const createPruner = (delimiter: string, prune: CompileOptions['prune']) => {
  const duplication = prune === 'all' || prune === 'duplication';
  const trailing = prune === 'all' || prune === 'trailing';
  const duplicated = delimiter.repeat(2);
  let pruneRegex: RegExp | undefined;

  return (path: string): string => {
    if (duplication && path.includes(duplicated)) {
      pruneRegex ??= buildPruneRegex(delimiter, duplication, trailing);

      return path.replace(pruneRegex, '');
    }

    if (trailing && path.length > delimiter.length && path.endsWith(delimiter)) {
      return path.slice(0, path.length - delimiter.length);
    }

    return path;
  };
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
  let encoded = '';

  for (let i = 0; i < parts.length; i++) {
    if (i > 0) {
      encoded += delimiter;
    }

    // Holes in a sparse array stay empty, as in `join`.
    if (i in parts) {
      encoded += encodeValue(String(parts[i]));
    }
  }

  return encoded;
};

const compile = ((
  route: string,
  options: CompileOptions & EncodeOptions & ConstraintOptions = {},
): ((params?: CompileParams) => string) => {
  const { delimiter, prune, encode, constraints } = { ...defaultOptions, ...options };
  const segments = tokenize(route);
  const prunePath = createPruner(delimiter, prune);
  const hasDoubled = createDoubledTest(delimiter);
  const encodeValue = encode === true ? encodeURIComponent : encode || undefined;
  const resolveConstraint = createConstraintResolver(constraints);
  const doubled = delimiter.repeat(2);
  const parts: (string | PreparedSegment)[] = [];
  let checkValues = Boolean(prune) && delimiter.length === 1;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;

    if (isParameterToken(segment)) {
      parts.push(prepareConstraints(segment, resolveConstraint));
    } else if (segment.value) {
      parts.push(segment.value);
      checkValues &&= !segment.value.includes(doubled);
    }
  }

  const lastPart = parts.at(-1);

  checkValues &&= !(typeof lastPart === 'string' && lastPart.endsWith(delimiter));

  // With a one-character delimiter, a non-empty value that neither starts nor ends with it and has no
  // doubled delimiter cannot give the path anything to prune.
  const isCleanValue = (value: string): boolean =>
    value !== '' &&
    (!value.includes(delimiter) ||
      !(value.startsWith(delimiter) || value.endsWith(delimiter) || hasDoubled(value)));

  const buildParam = (segment: PreparedSegment, params: CompileParams): string => {
    const { name, optional } = segment;
    const rawValue = params[name];

    if (
      typeof rawValue === 'string' &&
      rawValue !== '' &&
      !segment.constraints.length &&
      !(encodeValue && segment.wildcard)
    ) {
      return encodeValue ? encodeValue(rawValue) : rawValue;
    }

    const value = is.array(rawValue) ? rawValue.join(delimiter) : rawValue;
    const empty = value === '';

    if (is.nullish(value) || (empty && !optional)) {
      if (optional) {
        return '';
      }

      throw new PathKitError(
        `[Compile] Missing required parameter: ${name}`,
        'missing-param',
        name,
      );
    }

    if (!is.string(value) && !is.number(value) && !is.bool(value)) {
      throw new PathKitError(
        `[Compile] Parameter '${name}' value must be a string, number or boolean,` +
          ` instead received: '${String(value)}' (${typeOf(value)}).`,
        'invalid-param',
        name,
      );
    }

    if (segment.constraints.length && !empty) {
      validateConstraints(name, value, segment.constraints);
    }

    return encodeValue
      ? encodeParamValue(rawValue, value, segment.wildcard, delimiter, encodeValue)
      : String(value);
  };

  return (params = {}) => {
    let path = '';
    let clean = checkValues;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]!;

      if (typeof part === 'string') {
        path += part;
        continue;
      }

      const value = buildParam(part, params);

      clean &&= isCleanValue(value);
      path += value;
    }

    return clean ? path : prunePath(path);
  };
}) as CompileMethod;

export type { CompileOptions, CompileParams, EncodeOptions, EncodeParam };
export default compile;
