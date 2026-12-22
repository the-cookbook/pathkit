import type { MatchResult } from '@cookbook/pathkit';
import { propertyKey, quote, type ParamShape } from './describe';
import { escapeHtml, highlightCode, tone } from './highlight';
import { defaults, type Prune, type State } from './state';

const pruneOption = (prune: Prune): 'all' | 'duplication' | 'trailing' | false =>
  prune === 'off' ? false : prune;

const keyword = (word: string): string => `<span class="code-keyword">${word}</span>`;

const stringLiteral = (value: string): string =>
  `<span class="code-string">${escapeHtml(quote(value))}</span>`;

const optionsCode = (entries: readonly [string, string | boolean, boolean][]): string => {
  const fields = entries
    .filter(([, , changed]) => changed)
    .map(
      ([name, value]) =>
        `${name}: ${typeof value === 'string' ? stringLiteral(value) : keyword(String(value))}`,
    );

  return fields.length ? `, { ${fields.join(', ')} }` : '';
};

const importLine = (name: string): string =>
  `${keyword('import')} { ${name} } ${keyword('from')} ${stringLiteral('@cookbook/pathkit')};`;

const matchCode = (state: State): string => {
  const options = optionsCode([
    ['delimiter', state.delimiter, state.delimiter !== defaults.delimiter],
    ['sensitive', state.sensitive, state.sensitive !== defaults.sensitive],
    ['end', state.end, state.end !== defaults.end],
    ['trailing', state.trailing, state.trailing !== defaults.trailing],
    ['decode', state.decode, state.decode !== defaults.decode],
    ['wildcardFormat', 'array', state.arrays],
    ['strict', state.strict, state.strict !== defaults.strict],
  ]);

  return [
    importLine('match'),
    '',
    `${keyword('const')} matchPath = match(${stringLiteral(state.route)}${options});`,
    '',
    ...state.paths.map((path) => `matchPath(${stringLiteral(path)});`),
  ].join('\n');
};

const buildCode = (state: State, values: Record<string, string>): string => {
  const options = optionsCode([
    ['delimiter', state.delimiter, state.delimiter !== defaults.delimiter],
    ['prune', pruneOption(state.prune), state.prune !== defaults.prune],
    ['encode', state.encode, state.encode !== defaults.encode],
  ]);
  const fields = Object.entries(values).map(
    ([name, value]) =>
      `${propertyKey(name) === name ? name : stringLiteral(name)}: ${stringLiteral(value)}`,
  );

  return [
    importLine('compile'),
    '',
    `${keyword('const')} buildPath = compile(${stringLiteral(state.route)}${options});`,
    '',
    `buildPath(${fields.length ? `{ ${fields.join(', ')} }` : ''});`,
  ].join('\n');
};

const typeKey = (param: ParamShape, index: number): string =>
  `<span class="type-key ${tone(index)}">${escapeHtml(propertyKey(param.name))}</span>`;

const objectType = (
  shape: readonly ParamShape[],
  value: (param: ParamShape) => string,
  optionalSuffix: string,
): string => {
  if (shape.length === 0) {
    return highlightCode('{}');
  }

  const lines = shape.map(
    (param, index) =>
      `  ${typeKey(param, index)}${highlightCode(`${param.optional ? '?' : ''}: ${value(param)}${param.optional ? optionalSuffix : ''};`)}`,
  );

  return `${highlightCode('{')}\n${lines.join('\n')}\n${highlightCode('}')}`;
};

const jsonKey = (name: string, className = 'code-key'): string =>
  `<span class="${className}">${escapeHtml(JSON.stringify(name))}</span>${highlightCode(':')} `;

const resultJson = (result: MatchResult, shape: readonly ParamShape[]): string => {
  if (!result.match) {
    return [
      highlightCode('{'),
      `  ${jsonKey('match')}${highlightCode('false,')}`,
      `  ${jsonKey('params')}${highlightCode('null')}`,
      highlightCode('}'),
    ].join('\n');
  }

  const entries = Object.entries(result.params);
  const params = entries.map(([name, value], index) => {
    const position = shape.findIndex((param) => param.name === name);

    return `    ${jsonKey(name, `type-key ${tone(position)}`)}${highlightCode(JSON.stringify(value) + (index < entries.length - 1 ? ',' : ''))}`;
  });

  return [
    highlightCode('{'),
    `  ${jsonKey('match')}${highlightCode('true,')}`,
    `  ${jsonKey('path')}${highlightCode(`${JSON.stringify(result.path)},`)}`,
    params.length
      ? `  ${jsonKey('params')}${highlightCode('{')}\n${params.join('\n')}\n  ${highlightCode('}')}`
      : `  ${jsonKey('params')}${highlightCode('{}')}`,
    highlightCode('}'),
  ].join('\n');
};

export { buildCode, matchCode, objectType, pruneOption, resultJson };
