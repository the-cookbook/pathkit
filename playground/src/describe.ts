import type { ScannedConstraint, ScannedParam } from './pattern';

type ParamShape = Pick<ScannedParam, 'name' | 'optional' | 'wildcard'> & {
  constraints: readonly Pick<ScannedConstraint, 'type' | 'params'>[];
};

const range = (args: string): string => {
  const [low = '', high = ''] = args.split(',');

  return `from ${low.trim()} to ${high.trim()}`;
};

const constraintMeanings: Record<string, (args: string) => string> = {
  int: () => 'an integer',
  decimal: () => 'a decimal number',
  uuid: () => 'a UUID',
  hex: () => 'hexadecimal digits',
  min: (args) => `at least ${args}`,
  max: (args) => `at most ${args}`,
  range,
  minlength: (args) => `at least ${args} characters`,
  maxlength: (args) => `at most ${args} characters`,
  length: (args) => `exactly ${args} characters`,
  list: (args) => `one of ${args.split('|').join(', ')}`,
  regex: (args) => `text that matches ${args}`,
};

const describeConstraint = ({ type, params }: Pick<ScannedConstraint, 'type' | 'params'>): string =>
  constraintMeanings[type]?.(params) ?? 'checked by a custom constraint';

const describeParam = (param: ParamShape, delimiter: string): string => {
  const reach = param.wildcard
    ? 'The rest of the path, delimiters included'
    : delimiter
      ? `One segment, up to the next "${delimiter}"`
      : 'Any text';
  const checks = param.constraints.map(describeConstraint);
  const sentence = checks.length ? `${reach}: ${checks.join(', ')}.` : `${reach}.`;

  return param.optional ? `${sentence} Can be left out.` : sentence;
};

const numeric = new Set(['int', 'decimal', 'min', 'max', 'range']);

const quote = (value: string): string =>
  `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

const listInput = (value: string): string[] => {
  const asNumber = Number(value);
  const variants = [quote(value)];

  if (value.trim() !== '' && Number.isFinite(asNumber) && String(asNumber) === value) {
    variants.push(value);
  }

  if (value === 'true' || value === 'false') {
    variants.push(value);
  }

  return variants;
};

const intersect = (parts: readonly (string | undefined)[], identity: string): string => {
  const unique = [...new Set(parts.filter((part): part is string => part !== undefined))];

  if (unique.length === 0) {
    return identity;
  }

  if (unique.length === 1) {
    return unique[0]!;
  }

  return unique.map((part) => (part.includes('|') ? `(${part})` : part)).join(' & ');
};

// Mirrors the types pathkit infers from a route literal (`InferCompileParams`, `InferMatchParams`).
const buildType = (param: ParamShape): string => {
  const base = intersect(
    param.constraints.map(({ type, params }) => {
      if (numeric.has(type)) {
        return 'number | `${number}`';
      }

      if (type === 'uuid' || type === 'hex') {
        return 'string';
      }

      return type === 'list' ? params.split('|').flatMap(listInput).join(' | ') : undefined;
    }),
    'string | number | boolean',
  );

  return param.wildcard ? `${base} | readonly (string | number | boolean)[]` : base;
};

const matchType = (param: ParamShape, wildcardFormat: 'string' | 'array'): string => {
  if (param.wildcard && wildcardFormat === 'array') {
    return 'string[]';
  }

  return intersect(
    param.constraints.map(({ type, params }) => {
      if (numeric.has(type)) {
        return '`${number}`';
      }

      return type === 'list' ? params.split('|').map(quote).join(' | ') : undefined;
    }),
    'string',
  );
};

const propertyKey = (name: string): string =>
  /^[$A-Z_a-z][\w$]*$/.test(name) ? name : quote(name);

export { buildType, describeConstraint, describeParam, matchType, propertyKey, quote };
export type { ParamShape };
