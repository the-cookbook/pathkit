import tokenize from './tokenize';
import validateConstraints from './validate-constraints';
import escapeRegex from './utils/escape-regex';
import { PathKitError } from './errors';
import { createConstraintResolver, type ConstraintResolver } from './utils/get-constraint';
import { is } from './utils/is';
import { isLiteralToken, isParameterToken } from './utils/segment-filters';
import type { ConstraintOptions, MatchedParam, ParameterSegment, RouteSegment } from './contracts';

type WildcardFormat = 'string' | 'array';

type DecodeParam = (value: string) => string;

interface MatchOptions {
  delimiter?: string;
  trailing?: boolean;
  strict?: boolean;
  sensitive?: boolean;
  end?: boolean;
  wildcardFormat?: WildcardFormat;
  decode?: boolean | DecodeParam;
}

type ResolvedMatchOptions = Required<MatchOptions>;

interface CompiledParam {
  name: string;
  segment: ParameterSegment;
}

interface CompiledRoute {
  pattern: RegExp;
  params: CompiledParam[];
}

interface MatchSuccess {
  match: true;
  path: string;
  params: MatchedParam;
}

interface MatchFailure {
  match: false;
  params: null;
}

type MatchResult = MatchSuccess | MatchFailure;

const defaultOptions: ResolvedMatchOptions = {
  delimiter: '/',
  trailing: true,
  sensitive: false,
  strict: false,
  end: true,
  wildcardFormat: 'string',
  decode: false,
};

const resolveOptions = (options: MatchOptions): ResolvedMatchOptions => ({
  ...defaultOptions,
  ...options,
});

const decodeMatchedValue = (value: string, decode: ResolvedMatchOptions['decode']): string => {
  if (!decode) {
    return value;
  }

  if (decode === true) {
    return decodeURIComponent(value);
  }

  return decode(value);
};

const getDefaultParamPattern = (paramSegment: ParameterSegment, delimiter: string): string => {
  if (paramSegment.wildcard) {
    return '.*';
  }

  return `[^${escapeRegex(delimiter)}]+`;
};

const getConstraintPattern = (
  paramSegment: ParameterSegment,
  options: ResolvedMatchOptions,
  resolveConstraint: ConstraintResolver,
): string | undefined => {
  if (!paramSegment.constraints.length) {
    return undefined;
  }

  for (const constraint of paramSegment.constraints) {
    const validator = resolveConstraint(constraint.type);

    if (!validator) {
      if (options.strict) {
        throw new PathKitError(
          `[Match] Constraint '${constraint.type}' declared for '${paramSegment.name}' parameter is not registered.`,
          'unknown-constraint',
          paramSegment.name,
        );
      }

      continue;
    }

    if (options.strict) {
      continue;
    }

    const constraintRegExp = validator.toRegExp(constraint.params);

    if (constraintRegExp) {
      return constraintRegExp;
    }
  }

  return undefined;
};

const formatMatchedValue = (
  value: string,
  paramSegment: ParameterSegment,
  options: ResolvedMatchOptions,
): string | string[] => {
  if (!paramSegment.wildcard) {
    return decodeMatchedValue(value, options.decode);
  }

  if (options.wildcardFormat === 'string') {
    return decodeMatchedValue(value, options.decode);
  }

  if (!value) {
    return [];
  }

  return value
    .split(options.delimiter)
    .map((segment) => decodeMatchedValue(segment, options.decode));
};

const getConstraintValue = (value: string | string[], delimiter: string): string => {
  if (Array.isArray(value)) {
    return value.join(delimiter);
  }

  return value;
};

const getRegexEnding = (
  routeSource: string,
  escapedDelimiter: string,
  options: ResolvedMatchOptions,
): string => {
  if (options.end) {
    return options.trailing ? `${escapedDelimiter}?$` : '$';
  }

  if (routeSource.endsWith(escapedDelimiter)) {
    return '';
  }

  return `(?=${escapedDelimiter}|$)`;
};

const assertUniqueParamName = (name: string, seenParamNames: Set<string>): void => {
  if (seenParamNames.has(name)) {
    throw new PathKitError(
      `[Match] Duplicate parameter name '${name}' is not allowed.`,
      'duplicate-param',
      name,
    );
  }

  seenParamNames.add(name);
};

const getLiteralValue = (segment: RouteSegment | undefined): string | undefined =>
  segment && isLiteralToken(segment) ? segment.value : undefined;

const buildOptionalParamPattern = (
  paramName: string,
  paramPattern: string,
  segmentIndex: number,
  segments: readonly RouteSegment[],
  regexParts: string[],
  delimiter: string,
): string => {
  const previousLiteral = getLiteralValue(segments[segmentIndex - 1]);

  if (!previousLiteral) {
    return `(?<${paramName}>${paramPattern})?`;
  }

  const separator = previousLiteral.at(-1) ?? delimiter;
  const precedingLiteral = previousLiteral.slice(0, -1);

  regexParts.pop();

  return `${escapeRegex(precedingLiteral)}(?:${escapeRegex(separator)}(?<${paramName}>${paramPattern}))?`;
};

const lineTerminators = '\\n\\r\\u2028\\u2029';
const lineTerminator = new RegExp(`[${lineTerminators}]`);

const getFollowingPattern = (
  text: string,
  escapedText: string,
  wildcard: boolean,
  escapedDelimiter: string,
): string => {
  const char = `[^${escapedDelimiter}]`;
  const run = wildcard ? `(?!.)${char}+|` : '';

  if (text === '') {
    return `${run}${char}`;
  }

  const end = text.length === 1 ? escapedText : escapeRegex(text.slice(-1));
  const free = `[^${escapedDelimiter}${wildcard ? lineTerminators : ''}${end}]`;

  if (text.length === 1) {
    const tail = `${run}${end}`;

    return `${free}+(?:${tail})?|${tail}`;
  }

  return `${free}*(?:${end}(?<!${escapedText})${free}*)*${wildcard ? `(?:${run}${char})` : char}`;
};

const getWildcardFollowingPattern = (
  text: string,
  escapedText: string,
  wildcard: boolean,
  escapedDelimiter: string,
): string => {
  const separator = lineTerminator.test(escapedDelimiter) ? '(?=.)' : '';
  const rest = wildcard ? '' : `(?:${separator}[${escapedDelimiter}].*)?`;

  if (text === '') {
    return rest;
  }

  const single = text.length === 1;
  const end = single ? escapedText : escapeRegex(text.slice(-1));
  const free = `[^${wildcard ? '' : escapedDelimiter}${lineTerminators}${end}]`;

  return single ? `${free}*${rest}` : `(?:${free}|${end}(?<!${escapedText}))*${rest}`;
};

const sharesCharacter = (text: string, delimiter: string): boolean =>
  delimiter.split('').some((character) => text.includes(character));

const canTake = (wildcard: boolean, text: string, options: ResolvedMatchOptions): boolean =>
  !(options.delimiter.length > 1 && options.delimiter.includes('-')) &&
  !sharesCharacter(text, options.delimiter) &&
  (options.sensitive || !sharesCharacter(text.toUpperCase(), options.delimiter.toUpperCase())) &&
  !(wildcard && lineTerminator.test(text));

const compiles = (source: string): boolean => {
  try {
    RegExp(source);

    return true;
  } catch {
    return false;
  }
};

const backReference = /\\[1-9k]/;

const containedPatterns = new Map<string, boolean>();

const isContained = (source: string): boolean => {
  let contained = containedPatterns.get(source);

  if (contained === undefined) {
    contained = compiles(source);
    containedPatterns.set(source, contained);
  }

  return contained;
};

// Rewriting param patterns keeps every match only when no constraint pattern refers back to a captured
// value or reaches past its own group, as an open `[` class, an unclosed lookbehind or `a)|(?:b` would,
// none of which compiles on its own, and no param name holds `>`, which ends a group name and leaves
// the rest of the name as pattern text.
const canRewrite = (
  params: readonly CompiledParam[],
  patterns: readonly (string | undefined)[],
): boolean =>
  params.every((param, index) => {
    const pattern = patterns[index];

    return (
      !param.name.includes('>') &&
      (pattern === undefined || (!backReference.test(pattern) && isContained(pattern)))
    );
  });

const buildRegexFromRoute = (
  segments: readonly RouteSegment[],
  options: ResolvedMatchOptions,
  resolveConstraint: ConstraintResolver,
  resolved?: readonly (string | undefined)[],
): CompiledRoute => {
  const regexParts: string[] = [];
  const params: CompiledParam[] = [];
  const seenParamNames = new Set<string>();
  const escapedDelimiter = escapeRegex(options.delimiter);
  const patterns: (string | undefined)[] = [];
  let previous: ParameterSegment | undefined;
  let wildcards = false;
  let rewritten = false;
  let text = '';
  let escapedText = '';

  for (const [index, segment] of segments.entries()) {
    if (isParameterToken(segment)) {
      const paramName = segment.name;
      const constraintPattern = resolved
        ? resolved[params.length]
        : getConstraintPattern(segment, options, resolveConstraint);
      const plain = constraintPattern === undefined;
      let paramPattern = constraintPattern ?? getDefaultParamPattern(segment, options.delimiter);
      const popped = segment.optional && Boolean(getLiteralValue(segments[index - 1]));

      if (!resolved && previous && plain) {
        // A wildcard after a wildcard needs only text without line terminators. Past an optional, a
        // wildcard follows a wildcard only when both params that can precede it are wildcards.
        const following = !segment.wildcard
          ? canTake(previous.wildcard, text, options) &&
            getFollowingPattern(text, escapedText, previous.wildcard, escapedDelimiter)
          : (wildcards ? !lineTerminator.test(text) : canTake(true, text, options)) &&
            getWildcardFollowingPattern(text, escapedText, wildcards, escapedDelimiter);

        if (following !== false) {
          paramPattern = following;
          rewritten = true;
        }
      }

      if (popped && previous && plain) {
        previous = segment.wildcard ? segment : previous;
        wildcards &&= segment.wildcard;
        text = text.slice(0, -1);
        escapedText = escapeRegex(text);
      } else {
        previous = plain && !popped ? segment : undefined;
        wildcards = segment.wildcard;
        text = '';
        escapedText = '';
      }

      patterns.push(constraintPattern);

      assertUniqueParamName(paramName, seenParamNames);

      params.push({
        name: paramName,
        segment,
      });

      if (segment.optional) {
        regexParts.push(
          buildOptionalParamPattern(
            paramName,
            paramPattern,
            index,
            segments,
            regexParts,
            options.delimiter,
          ),
        );

        continue;
      }

      regexParts.push(`(?<${paramName}>${paramPattern})`);
      continue;
    }

    if (isLiteralToken(segment) && segment.value) {
      const escaped = escapeRegex(segment.value);

      regexParts.push(escaped);
      text += segment.value;
      escapedText += escaped;
    }
  }

  if (rewritten && !canRewrite(params, patterns)) {
    return buildRegexFromRoute(segments, options, resolveConstraint, patterns);
  }

  const routeSource = regexParts.join('');
  const source = `^${routeSource}${getRegexEnding(routeSource, escapedDelimiter, options)}`;
  const flags = options.sensitive ? '' : 'i';

  if (rewritten) {
    // A route that fails to compile reports the regex it had before any rewrite.
    try {
      return { pattern: new RegExp(source, flags), params };
    } catch {
      return buildRegexFromRoute(segments, options, resolveConstraint, patterns);
    }
  }

  return { pattern: new RegExp(source, flags), params };
};

const match = (route: string, options: MatchOptions & ConstraintOptions = {}) => {
  const resolvedOptions = resolveOptions(options);
  const resolveConstraint = createConstraintResolver(options.constraints);
  const segments = tokenize(route);
  const compiledRoute = buildRegexFromRoute(segments, resolvedOptions, resolveConstraint);

  return (path: string): MatchResult => {
    const result = compiledRoute.pattern.exec(path);

    if (!result) {
      return {
        match: false,
        params: null,
      };
    }

    const params: MatchedParam = {};

    for (const compiledParam of compiledRoute.params) {
      const value = result.groups?.[compiledParam.name];

      if (is.nullish(value)) {
        params[compiledParam.name] = undefined;
        continue;
      }

      const matchedValue = formatMatchedValue(value, compiledParam.segment, resolvedOptions);
      const constraintValue = getConstraintValue(matchedValue, resolvedOptions.delimiter);

      try {
        validateConstraints(
          compiledParam.name,
          constraintValue,
          compiledParam.segment.constraints,
          resolveConstraint,
        );
      } catch (error) {
        if (resolvedOptions.strict) {
          throw error;
        }

        return {
          match: false,
          params: null,
        };
      }

      params[compiledParam.name] = matchedValue;
    }

    return {
      match: true,
      path: result[0],
      params,
    };
  };
};

export type { DecodeParam, MatchOptions, MatchResult, WildcardFormat };
export default match;
