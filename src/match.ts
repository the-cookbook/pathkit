import tokenize from './tokenize';
import validateConstraints, {
  prepareConstraints,
  type PreparedConstraint,
  type PreparedSegment,
} from './validate-constraints';
import escapeRegex from './utils/escape-regex';
import { PathKitError } from './errors';
import { createConstraintResolver, type ConstraintResolver } from './utils/get-constraint';
import { is } from './utils/is';
import { isLiteralToken, isParameterToken } from './utils/segment-filters';
import type {
  ConstraintOptions,
  LiteralSegment,
  MatchedParam,
  ParameterSegment,
  RouteSegment,
} from './contracts';
import type { MatchParams, ScopedConstraints, ValidRoute } from './route-params';

type WildcardFormat = 'string' | 'array';

type DecodeParam = (value: string) => string;

interface MatchOptions {
  delimiter?: string | undefined;
  trailing?: boolean | undefined;
  strict?: boolean | undefined;
  sensitive?: boolean | undefined;
  end?: boolean | undefined;
  wildcardFormat?: WildcardFormat | undefined;
  decode?: boolean | DecodeParam | undefined;
}

type ResolvedMatchOptions = { [Key in keyof MatchOptions]-?: NonNullable<MatchOptions[Key]> };

interface CompiledParam {
  name: string;
  source: string;
  formatted: boolean;
  plain: boolean;
  segment: PreparedSegment;
}

interface Probe {
  index: number;
  mask: number;
  code: number;
}

interface ReadStep {
  name: string;
  skip: number;
  optional: boolean;
  wildcard: boolean;
  last: boolean;
  format: ((value: string) => string | string[]) | undefined;
}

// 'none' leaves required params ungrouped, which only the default param patterns allow.
type Capture = 'named' | 'indexed' | 'none';

interface CompiledRoute {
  params: CompiledParam[];
  named: boolean;
  constrained: boolean;
  formatted: boolean;
}

interface MatchSuccess<Params = MatchedParam> {
  match: true;
  path: string;
  params: Params;
}

interface MatchFailure {
  match: false;
  params: null;
}

type MatchResult<Params = MatchedParam> = MatchSuccess<Params> | MatchFailure;

type MatchMethod = <
  Route extends string,
  Format extends WildcardFormat = 'string',
  Scoped extends string = never,
>(
  route: ValidRoute<Route>,
  options?: MatchOptions & { wildcardFormat?: Format | undefined } & ScopedConstraints<Scoped>,
) => (path: string) => MatchResult<MatchParams<Route, Format, Scoped>>;

// Defaults also replace options given as `undefined`, which the option types allow.
const resolveOptions = ({
  delimiter = '/',
  trailing = true,
  sensitive = false,
  strict = false,
  end = true,
  wildcardFormat = 'string',
  decode = false,
}: MatchOptions): ResolvedMatchOptions => ({
  delimiter,
  trailing,
  sensitive,
  strict,
  end,
  wildcardFormat,
  decode,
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

// A longer delimiter excludes only itself from a value, not each of its characters: `::` allows `a:b`.
const getDefaultParamPattern = (
  paramSegment: ParameterSegment,
  delimiter: string,
  escapedDelimiter: string,
): string => {
  if (paramSegment.wildcard) {
    return '.*';
  }

  return delimiter.length > 1 ? `(?:(?!${escapedDelimiter})[^])+` : `[^${escapedDelimiter}]+`;
};

const throwUnregisteredConstraint = (paramName: string, type: string): never => {
  throw new PathKitError(
    `[Match] Constraint '${type}' declared for '${paramName}' parameter is not registered.`,
    'unknown-constraint',
    paramName,
  );
};

const getConstraintPattern = (constraints: readonly PreparedConstraint[]): string | undefined => {
  for (let i = 0; i < constraints.length; i++) {
    const { validator, params } = constraints[i]!;
    const constraintRegExp = validator.toRegExp(params);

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

  const parts = value.split(options.delimiter);

  for (let i = 0; i < parts.length; i++) {
    parts[i] = decodeMatchedValue(parts[i]!, options.decode);
  }

  return parts;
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
    if (!options.trailing || !escapedDelimiter) {
      return '$';
    }

    return options.delimiter.length > 1 ? `(?:${escapedDelimiter})?$` : `${escapedDelimiter}?$`;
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

const assertGroupNames = (params: readonly CompiledParam[]): void => {
  for (let i = 0; i < params.length; i++) {
    const { name } = params[i]!;

    if (!groupName.test(name)) {
      throw new PathKitError(
        `[Match] Parameter name '${name}' is not a valid JavaScript identifier.`,
        'invalid-pattern',
        name,
      );
    }
  }
};

// Only a delimiter before an optional param is left out with it, as `compile()` prunes it. Any other
// text before it stays required: `/users{id?}` matches `/users`.
const endsWithDelimiter = (
  segment: RouteSegment | undefined,
  delimiter: string,
): segment is LiteralSegment & { value: string } =>
  segment !== undefined &&
  isLiteralToken(segment) &&
  delimiter !== '' &&
  segment.value?.endsWith(delimiter) === true;

const plainGroupName = /^[$A-Z_a-z][\w$]*$/;
const groupName = /^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u;
const captureSyntax = /^\?|\((?!\?)|\(\?<(?![=!])|\\k/;

// Unnamed groups avoid the per-match `groups` object. They behave identically only when every name is
// a valid group name and no constraint pattern adds groups or named back-references, turns its own
// group into syntax (a leading `?`) or can swallow the next group (an open `[` class or a trailing `\`). Otherwise the original named-group regex is
// built, which also reproduces compile errors unchanged.
const isIndexSafe = (name: string, constraintPattern: string | undefined): boolean =>
  plainGroupName.test(name) &&
  (constraintPattern === undefined ||
    !(
      captureSyntax.test(constraintPattern) ||
      constraintPattern.includes('[') ||
      constraintPattern.endsWith('\\')
    ));

const lineTerminators = '\\n\\r\\u2028\\u2029';
const lineTerminator = new RegExp(`[${lineTerminators}]`);

const anyBut = (excluded: string, delimiter: string, escapedDelimiter: string): string =>
  delimiter.length > 1
    ? `(?:(?!${escapedDelimiter})[^${excluded}])`
    : `[^${escapedDelimiter}${excluded}]`;

const getFollowingPattern = (
  text: string,
  escapedText: string,
  wildcard: boolean,
  delimiter: string,
  escapedDelimiter: string,
): string => {
  const char = anyBut('', delimiter, escapedDelimiter);
  const run = wildcard ? `(?=[${lineTerminators}])${char}+|` : '';

  if (text === '') {
    return wildcard ? `(?:${run}${char})` : char;
  }

  const single = text.length === 1;
  const end = single ? escapedText : escapeRegex(text.slice(-1));
  const free = anyBut(`${wildcard ? lineTerminators : ''}${end}`, delimiter, escapedDelimiter);
  const notEnding = `${end}(?<!${escapedText})`;
  const taken = single ? `${free}+` : `(?:${free}|${notEnding})${free}*(?:${notEnding}${free}*)*`;
  const tail = `${run}${end}${single ? '' : `(?<=${escapedText})`}`;

  return `(?:${taken}(?:${tail})?|${tail})`;
};

const getWildcardFollowingPattern = (
  text: string,
  escapedText: string,
  wildcard: boolean,
  delimiter: string,
  escapedDelimiter: string,
): string => {
  const rest = wildcard || lineTerminator.test(delimiter) ? '' : `(?:${escapedDelimiter}.*)?`;

  if (text === '') {
    return rest;
  }

  const single = text.length === 1;
  const end = single ? escapedText : escapeRegex(text.slice(-1));
  const free = wildcard
    ? `[^${lineTerminators}${end}]`
    : anyBut(lineTerminators + end, delimiter, escapedDelimiter);

  return single ? `${free}*${rest}` : `(?:${free}|${end}(?<!${escapedText}))*${rest}`;
};

const sharesCharacter = (text: string, delimiter: string): boolean => {
  for (let i = 0; i < delimiter.length; i++) {
    if (text.includes(delimiter[i]!)) {
      return true;
    }
  }

  return false;
};

const canTake = (wildcard: boolean, text: string, options: ResolvedMatchOptions): boolean =>
  !sharesCharacter(text, options.delimiter) &&
  (options.sensitive || !sharesCharacter(text.toUpperCase(), options.delimiter.toUpperCase())) &&
  !(wildcard && lineTerminator.test(text));

// A wildcard after a wildcard needs only text without line terminators: the earlier one can take any
// other text, delimiters included. After a param, the wildcard may end inside a delimiter of several
// characters, which a pattern that stops before the delimiter would reject.
const getRestrictedPattern = (
  param: CompiledParam,
  anchor: ParameterSegment | undefined,
  text: string,
  options: ResolvedMatchOptions,
  escapedDelimiter: string,
): string | undefined => {
  if (!anchor || !param.plain) {
    return undefined;
  }

  const { delimiter } = options;

  if (!param.segment.wildcard) {
    return canTake(anchor.wildcard, text, options)
      ? getFollowingPattern(text, escapeRegex(text), anchor.wildcard, delimiter, escapedDelimiter)
      : undefined;
  }

  return (
    anchor.wildcard
      ? !lineTerminator.test(text)
      : delimiter.length === 1 && canTake(true, text, options)
  )
    ? getWildcardFollowingPattern(
        text,
        escapeRegex(text),
        anchor.wildcard,
        delimiter,
        escapedDelimiter,
      )
    : undefined;
};

const compiles = (source: string): boolean => {
  try {
    RegExp(source);

    return true;
  } catch {
    return false;
  }
};

// Duplicate named groups are ES2025: Node 20 and 22 reject them, so named-group routes do not branch there.
const duplicateNames = compiles('(?<a>x)|(?<a>y)');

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
const canRewrite = (params: readonly CompiledParam[]): boolean => {
  for (let i = 0; i < params.length; i++) {
    const { name, plain, source } = params[i]!;

    if (name.includes('>') || (!plain && (backReference.test(source) || !isContained(source)))) {
      return false;
    }
  }

  return true;
};

interface Optional {
  param: CompiledParam;
  prefix: string;
}

// Branching every optional of a run doubles the regex each time, so a longer run branches only at its
// last optional.
const maxBranchedOptionals = 4;

const toGroup = (
  param: CompiledParam,
  source: string,
  capture: Capture,
  reads: CompiledParam[] | undefined,
): string => {
  if (capture === 'named') {
    return `(?<${param.name}>${source})`;
  }

  if (capture === 'none') {
    return param.segment.optional ? `(?:${source})` : source;
  }

  reads?.push(param);

  return `(${source})`;
};

const buildRouteSource = (
  segments: readonly RouteSegment[],
  params: readonly CompiledParam[],
  options: ResolvedMatchOptions,
  escapedDelimiter: string,
  capture: Capture,
  reads?: CompiledParam[],
  rewrite = true,
): string => {
  const { delimiter } = options;
  const regexParts: string[] = [];
  let position = 0;
  let previous: ParameterSegment | undefined;
  let rewritable = rewrite ? undefined : false;
  let text = '';
  let run: Optional[] | undefined;
  let runAnchor: ParameterSegment | undefined;
  let runText = '';
  const canBranch = capture !== 'named' || duplicateNames;

  const restrict = (
    param: CompiledParam,
    anchor: ParameterSegment | undefined,
    after: string,
  ): string | undefined => {
    const pattern = getRestrictedPattern(param, anchor, after, options, escapedDelimiter);

    if (pattern === undefined) {
      return undefined;
    }

    rewritable ??= canRewrite(params);

    return rewritable ? pattern : undefined;
  };

  const toPart = (
    param: CompiledParam,
    anchor: ParameterSegment | undefined,
    after: string,
    groupReads: CompiledParam[] | undefined,
  ): string => {
    const group = toGroup(
      param,
      restrict(param, anchor, after) ?? param.source,
      capture,
      groupReads,
    );

    return param.segment.optional ? `${group}?` : group;
  };

  // With an optional present, the params after it follow it; with it absent, they follow the anchor
  // before it. Each case gets its own patterns unless both give the same ones. Without a branch, the
  // params after it keep a restriction only when both cases agree on it.
  const buildRun = (
    index: number,
    anchor: ParameterSegment | undefined,
    before: string,
    last: CompiledParam | undefined,
    tail: string,
    runReads: CompiledParam[] | undefined,
  ): string => {
    if (index === run!.length) {
      return `${escapeRegex(tail)}${last ? toPart(last, anchor, before + tail, runReads) : ''}`;
    }

    const { param, prefix } = run![index]!;
    const head = `${escapedDelimiter}${toGroup(param, restrict(param, anchor, before + prefix + delimiter) ?? param.source, capture, runReads)}`;
    const present = param.plain ? param.segment : undefined;
    const absent = before + prefix;
    const same =
      present === undefined
        ? anchor === undefined
        : anchor?.wildcard === present.wildcard && absent === '';

    if (same || !canBranch || (run!.length > maxBranchedOptionals && index < run!.length - 1)) {
      return `${escapeRegex(prefix)}(?:${head})?${buildRun(index + 1, same ? present : undefined, '', last, tail, runReads)}`;
    }

    const presentReads: CompiledParam[] = [];
    const absentReads: CompiledParam[] = [];
    const ifPresent = buildRun(index + 1, present, '', last, tail, presentReads);
    const ifAbsent = buildRun(index + 1, anchor, absent, last, tail, absentReads);

    runReads?.push(...presentReads);

    if (ifPresent === ifAbsent) {
      return `${escapeRegex(prefix)}(?:${head})?${ifPresent}`;
    }

    runReads?.push(...absentReads);

    return `${escapeRegex(prefix)}(?:${head}${ifPresent}|${ifAbsent})`;
  };

  const closeRun = (last: CompiledParam | undefined, tail: string): void => {
    regexParts.push(buildRun(0, runAnchor, runText, last, tail, reads));
    run = undefined;
  };

  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index]!;

    if (isParameterToken(segment)) {
      const param = params[position]!;
      const before = segments[index - 1];

      position += 1;

      if (segment.optional && endsWithDelimiter(before, delimiter)) {
        if (run) {
          run.push({ param, prefix: text.slice(0, -delimiter.length) });
        } else {
          regexParts.pop();
          runAnchor = previous;
          runText = text.slice(0, text.length - before.value.length);
          run = [{ param, prefix: before.value.slice(0, -delimiter.length) }];
        }

        text = '';
        continue;
      }

      if (run) {
        closeRun(param, text);
      } else {
        regexParts.push(toPart(param, previous, text, reads));
      }

      previous = param.plain ? segment : undefined;
      text = '';
      continue;
    }

    if (isLiteralToken(segment) && segment.value) {
      if (!run) {
        regexParts.push(escapeRegex(segment.value));
      }

      text += segment.value;
    }
  }

  if (run) {
    closeRun(undefined, '');
    regexParts.push(escapeRegex(text));
  }

  return regexParts.join('');
};

const buildRegexSource = (
  segments: readonly RouteSegment[],
  params: readonly CompiledParam[],
  options: ResolvedMatchOptions,
  escapedDelimiter: string,
  capture: Capture,
  reads: CompiledParam[] | undefined,
  rewrite: boolean,
): string => {
  const routeSource = buildRouteSource(
    segments,
    params,
    options,
    escapedDelimiter,
    capture,
    reads,
    rewrite,
  );

  return `^${routeSource}${getRegexEnding(routeSource, escapedDelimiter, options)}`;
};

const buildPattern = (
  segments: readonly RouteSegment[],
  params: readonly CompiledParam[],
  options: ResolvedMatchOptions,
  escapedDelimiter: string,
  capture: Capture,
  reads?: CompiledParam[],
): RegExp => {
  const flags = options.sensitive ? '' : 'i';

  try {
    return new RegExp(
      buildRegexSource(segments, params, options, escapedDelimiter, capture, reads, true),
      flags,
    );
  } catch {
    // A route that fails to compile reports the regex it had before any rewrite.
    if (reads) {
      reads.length = 0;
    }

    return new RegExp(
      buildRegexSource(segments, params, options, escapedDelimiter, capture, reads, false),
      flags,
    );
  }
};

const compileRoute = (
  segments: readonly RouteSegment[],
  options: ResolvedMatchOptions,
  escapedDelimiter: string,
  resolveConstraint: ConstraintResolver,
): CompiledRoute => {
  const params: CompiledParam[] = [];
  const seenParamNames = new Set<string>();
  let named = false;
  let constrained = false;
  let formatted = false;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;

    if (!isParameterToken(segment)) {
      continue;
    }

    const prepared = prepareConstraints(segment, resolveConstraint, throwUnregisteredConstraint);
    const constraintPattern = options.strict
      ? undefined
      : getConstraintPattern(prepared.constraints);

    assertUniqueParamName(segment.name, seenParamNames);

    const formattedParam =
      Boolean(options.decode) || (segment.wildcard && options.wildcardFormat !== 'string');

    named ||= !isIndexSafe(segment.name, constraintPattern);
    constrained ||= segment.constraints.length > 0;
    formatted ||= formattedParam;
    params.push({
      name: segment.name,
      source:
        constraintPattern ?? getDefaultParamPattern(segment, options.delimiter, escapedDelimiter),
      formatted: formattedParam,
      plain: constraintPattern === undefined,
      segment: prepared,
    });
  }

  if (named) {
    assertGroupNames(params);
  }

  return { params, named, constrained, formatted };
};

// A route that starts with literal text rejects most paths by one character before its regex runs.
// The probe skips a delimiter that ends the literal when an optional param follows, since the pattern
// makes it optional, and skips the delimiter, which nearly every path has. Without the
// `sensitive` option, ASCII letters compare through bit 0x20, which is exact for the regex `i` flag:
// no other character folds to an ASCII letter.
const createProbe = (
  segments: readonly RouteSegment[],
  options: ResolvedMatchOptions,
): Probe | undefined => {
  const [first, next] = segments;
  const text = first && isLiteralToken(first) ? (first.value ?? '') : '';
  const end =
    next && isParameterToken(next) && next.optional && endsWithDelimiter(first, options.delimiter)
      ? text.length - options.delimiter.length
      : text.length;

  for (let i = 0; i < end; i++) {
    const code = text.charCodeAt(i);

    if (code < 128 && text[i] !== options.delimiter) {
      const lower = code | 0x20;
      const mask = !options.sensitive && lower >= 97 && lower <= 122 ? 0x20 : 0;

      return { index: i, mask, code: code | mask };
    }
  }

  return undefined;
};

const rejects = (path: string, probe: Probe | undefined): boolean =>
  probe !== undefined && (path.charCodeAt(probe.index) | probe.mask) !== probe.code;

const buildCapturingPattern = (
  segments: readonly RouteSegment[],
  params: readonly CompiledParam[],
  options: ResolvedMatchOptions,
  escapedDelimiter: string,
  named: boolean,
): { pattern: RegExp; named: boolean; reads: readonly CompiledParam[] } => {
  const build = (useNames: boolean) => {
    const reads: CompiledParam[] = [];
    const pattern = buildPattern(
      segments,
      params,
      options,
      escapedDelimiter,
      useNames ? 'named' : 'indexed',
      reads,
    );

    return { pattern, named: useNames, reads: useNames ? params : reads };
  };

  if (named) {
    return build(true);
  }

  try {
    return build(false);
  } catch {
    return build(true);
  }
};

const matchPlain =
  (pattern: RegExp, compiledParams: readonly CompiledParam[], probe: Probe | undefined) =>
  (path: string): MatchResult => {
    const result = rejects(path, probe) ? null : pattern.exec(path);

    if (!result) {
      return noMatch();
    }

    const params = new MatchedParams();

    for (let i = 0; i < compiledParams.length; i++) {
      const value = result[i + 1];

      if (value !== undefined) {
        params[compiledParams[i]!.name] = value;
      }
    }

    return { match: true, path: result[0], params };
  };

const caselessCharacter = /^[^A-Za-z\x80-\uffff]$/;

// When the whole path must match, the delimiter is one character without case variants, and every
// param ends at the next delimiter or at the end of the path, a passing `test` fixes where each value
// starts and ends: literals match one character per character. Values are then sliced instead of
// captured. Optional params and wildcards qualify only as the last segment.
const getStepFormat = (
  segment: ParameterSegment,
  options: ResolvedMatchOptions,
): ((value: string) => string | string[]) => {
  const { decode } = options;

  if (decode && (!segment.wildcard || options.wildcardFormat === 'string')) {
    return decode === true ? decodeURIComponent : decode;
  }

  return (value) => formatMatchedValue(value, segment, options);
};

const planReadSteps = (
  segments: readonly RouteSegment[],
  compiledParams: readonly CompiledParam[],
  options: ResolvedMatchOptions,
): ReadStep[] | undefined => {
  const { delimiter } = options;

  if (!options.end || !caselessCharacter.test(delimiter)) {
    return undefined;
  }

  const steps: ReadStep[] = [];
  let skip = 0;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;

    if (!isParameterToken(segment)) {
      skip += segment.value?.length ?? 0;
      continue;
    }

    const { name, optional, wildcard } = segment;
    const next = segments[i + 1];
    const previous = segments[i - 1];

    if (optional || wildcard) {
      if (next || (optional && !endsWithDelimiter(previous, delimiter))) {
        return undefined;
      }
    } else if (next && !(isLiteralToken(next) && next.value?.startsWith(delimiter))) {
      return undefined;
    }

    const { formatted } = compiledParams[steps.length]!;

    steps.push({
      name,
      skip: optional ? skip - 1 : skip,
      optional,
      wildcard,
      last: !next,
      format: formatted ? getStepFormat(segment, options) : undefined,
    });
    skip = 0;
  }

  return steps;
};

// Faster to fill than a `{}` literal in V8 (measured), and indistinguishable from one: the instances
// share its prototype and constructor.
// eslint-disable-next-line @typescript-eslint/no-empty-function
const MatchedParams = function MatchedParams() {} as unknown as new () => MatchedParam;

MatchedParams.prototype = Object.prototype;

const noMatch = (): MatchFailure => ({
  match: false,
  params: null,
});

// Past this length, a route that ends with a required wildcard tests a long path that has no line
// terminator against its pattern without the wildcard, built on first use: with nothing for `.` to
// reject, the wildcard takes any rest, and `includes` scans long text far faster than `.*` (measured).
const longPathLength = 128;

const hasLineTerminator = (text: string): boolean =>
  text.includes('\n') || text.includes('\r') || text.includes('\u2028') || text.includes('\u2029');

const matchByTest = (
  pattern: RegExp,
  steps: readonly ReadStep[],
  delimiter: string,
  probe: Probe | undefined,
  buildPrefixSource: (() => string) | undefined,
) => {
  const delimiterCode = delimiter.charCodeAt(0);
  let prefix: RegExp | undefined;

  return (path: string): MatchResult => {
    if (rejects(path, probe)) {
      return noMatch();
    }

    const split =
      buildPrefixSource !== undefined && path.length > longPathLength && !hasLineTerminator(path);
    const tested = split
      ? (prefix ??= new RegExp(`^${buildPrefixSource()}`, pattern.flags))
      : pattern;

    if (!tested.test(path)) {
      return noMatch();
    }

    const params = new MatchedParams();
    const { length } = path;
    let position = 0;

    for (let i = 0; i < steps.length; i++) {
      const { name, skip, optional, wildcard, last, format } = steps[i]!;

      position += skip;

      if (optional) {
        if (length - position <= (wildcard ? 0 : 1)) {
          break;
        }

        position += 1;
      }

      let end = last ? length : path.indexOf(delimiter, position);

      if (end === -1) {
        end = length;
      } else if (last && !wildcard && path.charCodeAt(length - 1) === delimiterCode) {
        end -= 1;
      }

      const value = path.slice(position, end);

      params[name] = format ? format(value) : value;
      position = end;
    }

    return { match: true, path, params };
  };
};

const match = ((route: string, options: MatchOptions & ConstraintOptions = {}) => {
  const resolvedOptions = resolveOptions(options);
  const { delimiter, strict } = resolvedOptions;
  const resolveConstraint = createConstraintResolver(options.constraints);
  const segments = tokenize(route);
  const escapedDelimiter = escapeRegex(delimiter);
  const compiled = compileRoute(segments, resolvedOptions, escapedDelimiter, resolveConstraint);
  const { params: compiledParams, constrained, formatted } = compiled;

  // Only the plain and slicing matchers probe. A constraint pattern can hold any regex, even an
  // alternation that escapes its group.
  const probe = constrained ? undefined : createProbe(segments, resolvedOptions);

  if (!compiled.named && !constrained) {
    const steps = planReadSteps(segments, compiledParams, resolvedOptions);

    if (steps) {
      // Reading by slices needs no captures, and `test` runs faster without them (measured).
      const pattern = buildPattern(
        segments,
        compiledParams,
        resolvedOptions,
        escapedDelimiter,
        'none',
      );
      const tail = steps.at(-1);
      const buildPrefixSource =
        tail?.wildcard && !tail.optional
          ? () =>
              buildRouteSource(
                segments.slice(0, -1),
                compiledParams,
                resolvedOptions,
                escapedDelimiter,
                'none',
              )
          : undefined;

      return matchByTest(pattern, steps, delimiter, probe, buildPrefixSource);
    }
  }

  const { pattern, named, reads } = buildCapturingPattern(
    segments,
    compiledParams,
    resolvedOptions,
    escapedDelimiter,
    compiled.named,
  );

  if (!named && !constrained && !formatted) {
    return matchPlain(pattern, reads, probe);
  }

  const passesConstraints = (name: string, value: string, segment: PreparedSegment): boolean => {
    try {
      return validateConstraints(name, value, segment.constraints, strict);
    } catch (error) {
      if (strict) {
        throw error;
      }

      return false;
    }
  };

  return (path: string): MatchResult => {
    const result = pattern.exec(path);

    if (!result) {
      return noMatch();
    }

    const params = new MatchedParams();

    for (let i = 0; i < reads.length; i++) {
      const { name, formatted, segment } = reads[i]!;
      const value = named ? result.groups?.[name] : result[i + 1];

      // An empty optional param with constraints counts as not set, as in `compile()`: it is left out
      // unchecked, so a matched value always passes its constraints.
      if (is.nullish(value) || (!value && segment.optional && segment.constraints.length)) {
        continue;
      }

      const matchedValue = formatted ? formatMatchedValue(value, segment, resolvedOptions) : value;

      if (
        segment.constraints.length &&
        !passesConstraints(name, getConstraintValue(matchedValue, delimiter), segment)
      ) {
        return noMatch();
      }

      params[name] = matchedValue;
    }

    return {
      match: true,
      path: result[0],
      params,
    };
  };
}) as MatchMethod;

export type { DecodeParam, MatchOptions, MatchResult, WildcardFormat };
export default match;
