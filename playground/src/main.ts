import '@fontsource-variable/recursive/mono.css';
import './style.css';
import { compile, match, tokenize, type MatchResult, type RouteSegment } from '@cookbook/pathkit';
import { version } from '../../package.json';
import {
  buildType,
  describeConstraint,
  describeParam,
  matchType,
  propertyKey,
  quote,
  type ParamShape,
} from './describe';
import { escapeHtml, highlightType } from './highlight';
import { locate, type Span } from './locate';
import { scanRoute, type Piece, type Scan } from './pattern';
import { defaults, examples, readState, writeState, type Prune, type State } from './state';

const element = <T extends HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);

  if (!found) {
    throw new Error(`Missing ${selector}`);
  }

  return found;
};

const routeInput = element<HTMLTextAreaElement>('#route-input');
const pathInput = element<HTMLTextAreaElement>('#path-input');
const delimiterInput = element<HTMLInputElement>('#delimiter');
const anatomy = element<HTMLDivElement>('#anatomy');
const routeStatus = element<HTMLParagraphElement>('#route-status');
const paramsBox = element<HTMLDivElement>('#params');
const valuesBox = element<HTMLDivElement>('#values');
const matchResultBox = element<HTMLDivElement>('#match-result');
const buildResultBox = element<HTMLDivElement>('#build-result');
const matchCode = element<HTMLElement>('#match-code');
const buildCode = element<HTMLElement>('#build-code');
const matchTypeBox = element<HTMLElement>('#match-type');
const buildTypeBox = element<HTMLElement>('#build-type');
const segmentsBox = element<HTMLElement>('#segments');
const copyLink = element<HTMLButtonElement>('#copy-link');

const colors = 6;
const tone = (index: number): string => `p${String(index % colors)}`;

interface Failure {
  message: string;
  code?: string;
}

const toFailure = (error: unknown): Failure => {
  if (!(error instanceof Error)) {
    return { message: String(error) };
  }

  const { code } = error as Error & { code?: unknown };

  return typeof code === 'string' ? { message: error.message, code } : { message: error.message };
};

const renderFailure = ({ message, code }: Failure): string =>
  `<div class="failure">${code ? `<span class="code-chip">${escapeHtml(code)}</span>` : ''}<p>${escapeHtml(message)}</p></div>`;

const renderPieces = (text: string, pieces: readonly Piece[]): string =>
  pieces
    .map(({ role, start, end, param }) => {
      const classes = ['tok', `tok-${role}`];

      if (param !== undefined) {
        classes.push(tone(param));
      }

      return `<span class="${classes.join(' ')}">${escapeHtml(text.slice(start, end))}</span>`;
    })
    .join('');

const renderSpans = (text: string, spans: readonly Span[] | undefined): string => {
  if (!spans?.length) {
    return escapeHtml(text);
  }

  let html = '';
  let position = 0;

  for (const { param, start, end } of spans) {
    html += escapeHtml(text.slice(position, start));
    html += `<mark class="value-mark ${tone(param)}">${escapeHtml(text.slice(start, end))}</mark>`;
    position = end;
  }

  return html + escapeHtml(text.slice(position));
};

const mirrorOf = (input: HTMLTextAreaElement): HTMLElement => {
  const mirror = input.parentElement?.querySelector<HTMLElement>('.field-mirror');

  if (!mirror) {
    throw new Error('Missing field mirror');
  }

  return mirror;
};

let state: State = readState(location.hash);

const params = (segments: readonly RouteSegment[]): ParamShape[] =>
  segments.flatMap((segment) => (segment.type === 'parameter' ? [segment] : []));

const matchOptions = (current: State) => ({
  delimiter: current.delimiter,
  sensitive: current.sensitive,
  end: current.end,
  trailing: current.trailing,
  strict: current.strict,
  decode: current.decode,
  wildcardFormat: current.arrays ? ('array' as const) : ('string' as const),
});

const pruneOption = (prune: Prune): 'all' | 'duplication' | 'trailing' | false =>
  prune === 'off' ? false : prune;

const optionsCode = (entries: readonly [string, string | boolean, boolean][]): string => {
  const set = entries.filter(([, , changed]) => changed);

  if (set.length === 0) {
    return '';
  }

  const fields = set.map(([name, value]) => {
    const literal =
      typeof value === 'string'
        ? `<span class="code-string">${escapeHtml(quote(value))}</span>`
        : `<span class="code-keyword">${String(value)}</span>`;

    return `${name}: ${literal}`;
  });

  return `, { ${fields.join(', ')} }`;
};

const stringLiteral = (value: string): string =>
  `<span class="code-string">${escapeHtml(quote(value))}</span>`;

const renderMatchCode = (current: State): string => {
  const options = optionsCode([
    ['delimiter', current.delimiter, current.delimiter !== defaults.delimiter],
    ['sensitive', current.sensitive, current.sensitive !== defaults.sensitive],
    ['end', current.end, current.end !== defaults.end],
    ['trailing', current.trailing, current.trailing !== defaults.trailing],
    ['decode', current.decode, current.decode !== defaults.decode],
    ['wildcardFormat', 'array', current.arrays],
    ['strict', current.strict, current.strict !== defaults.strict],
  ]);

  return [
    `<span class="code-keyword">import</span> { match } <span class="code-keyword">from</span> ${stringLiteral('@cookbook/pathkit')};`,
    '',
    `<span class="code-keyword">const</span> matchPath = match(${stringLiteral(current.route)}${options});`,
    '',
    `matchPath(${stringLiteral(current.path)});`,
  ].join('\n');
};

const buildValues = (shape: readonly ParamShape[], current: State): Record<string, string> => {
  const values: Record<string, string> = {};

  for (const param of shape) {
    const value = current.values[param.name] ?? '';

    if (value !== '' || !param.optional) {
      values[param.name] = value;
    }
  }

  return values;
};

const renderBuildCode = (current: State, values: Record<string, string>): string => {
  const options = optionsCode([
    ['delimiter', current.delimiter, current.delimiter !== defaults.delimiter],
    ['prune', pruneOption(current.prune), current.prune !== defaults.prune],
    ['encode', current.encode, current.encode !== defaults.encode],
  ]);
  const fields = Object.entries(values).map(
    ([name, value]) =>
      `${propertyKey(name) === name ? name : stringLiteral(name)}: ${stringLiteral(value)}`,
  );

  return [
    `<span class="code-keyword">import</span> { compile } <span class="code-keyword">from</span> ${stringLiteral('@cookbook/pathkit')};`,
    '',
    `<span class="code-keyword">const</span> buildPath = compile(${stringLiteral(current.route)}${options});`,
    '',
    `buildPath(${fields.length ? `{ ${fields.join(', ')} }` : ''});`,
  ].join('\n');
};

const objectType = (
  shape: readonly ParamShape[],
  value: (param: ParamShape) => string,
  optionalSuffix: string,
): string => {
  const lines = shape.map(
    (param, index) =>
      `  <span class="type-key ${tone(index)}">${escapeHtml(propertyKey(param.name))}</span>${highlightType(`${param.optional ? '?' : ''}: ${value(param)}${param.optional ? optionalSuffix : ''};`)}`,
  );

  return (
    highlightType(lines.length ? '{\n' : '{}') +
    (lines.length ? `${lines.join('\n')}\n${highlightType('}')}` : '')
  );
};

let charWidth = 0;

const measureCharWidth = (): number => {
  const probe = document.createElement('span');

  probe.className = 'measure';
  probe.textContent = '0'.repeat(64);
  routeInput.parentElement!.append(probe);

  const width = probe.getBoundingClientRect().width / 64;

  probe.remove();

  return width;
};

const renderAnatomy = (scan: Scan): void => {
  if (!charWidth) {
    charWidth = measureCharWidth();
  }

  const padding = parseFloat(getComputedStyle(routeInput).paddingLeft);
  const mirror = getComputedStyle(mirrorOf(routeInput));
  const lineHeight = parseFloat(mirror.lineHeight);
  const flow =
    parseFloat(mirror.height) - parseFloat(mirror.paddingTop) - parseFloat(mirror.paddingBottom) >
    lineHeight * 1.5;
  const rowHeight = 34;
  const rows: number[] = [];

  anatomy.classList.toggle('is-flow', flow);

  anatomy.innerHTML = scan.params
    .map((param, index) => {
      const chips = [
        param.wildcard ? '<span class="chip">wildcard</span>' : '',
        ...param.constraints.map(
          (constraint) =>
            `<span class="chip" title="${escapeHtml(describeConstraint(constraint))}">${escapeHtml(constraint.type)}${constraint.params ? `(${escapeHtml(constraint.params)})` : ''}</span>`,
        ),
        param.optional ? '<span class="chip">optional</span>' : '',
      ].join('');

      const tag = `<span class="tag-name">${escapeHtml(param.name)}</span>${chips}`;

      if (flow) {
        return `<div class="tag ${tone(index)}">${tag}</div>`;
      }

      const left = padding + param.start * charWidth;

      return `<div class="bracket ${tone(index)}" style="left:${String(left)}px;width:${String((param.end - param.start) * charWidth)}px"></div><div class="tag ${tone(index)}" style="left:${String(left)}px">${tag}</div>`;
    })
    .join('');

  if (flow) {
    return;
  }

  const tags = anatomy.querySelectorAll<HTMLElement>('.tag');

  tags.forEach((tag) => {
    const left = parseFloat(tag.style.left);
    const right = left + tag.offsetWidth + 12;
    let row = rows.findIndex((end) => end <= left);

    if (row === -1) {
      row = rows.length;
      rows.push(right);
    } else {
      rows[row] = right;
    }

    tag.style.setProperty('--row', String(row));
  });

  anatomy.style.setProperty('--rows', String(rows.length));
  anatomy.style.setProperty('--row-height', `${String(rowHeight)}px`);
};

let renderedSignature: string | undefined;

const renderValueInputs = (shape: readonly ParamShape[]): void => {
  const signature = JSON.stringify(
    shape.map(({ name, optional, wildcard }) => [name, optional, wildcard]),
  );

  if (signature === renderedSignature) {
    return;
  }

  renderedSignature = signature;

  if (shape.length === 0) {
    valuesBox.innerHTML =
      '<p class="empty">This route has no params, so it always builds the same path.</p>';

    return;
  }

  valuesBox.innerHTML = shape
    .map((param, index) => {
      const id = `value-${String(index)}`;
      const hint = param.optional
        ? 'Leave empty to leave it out'
        : param.wildcard
          ? `docs${state.delimiter}guides`
          : '';

      return `<div class="value ${tone(index)}"><label for="${id}"><span class="value-name">${escapeHtml(param.name)}</span>${param.optional ? '<span class="value-note">optional</span>' : ''}</label><input id="${id}" type="text" spellcheck="false" autocomplete="off" data-param="${escapeHtml(param.name)}" placeholder="${escapeHtml(hint)}" /></div>`;
    })
    .join('');

  valuesBox.querySelectorAll<HTMLInputElement>('input[data-param]').forEach((input) => {
    input.value = state.values[input.dataset['param']!] ?? '';
  });
};

const renderParamsTable = (shape: readonly ParamShape[], current: State): string => {
  if (shape.length === 0) {
    return '<p class="empty">No params yet. Add one with <code>{name}</code>, then try <code>{id:int}</code> or <code>{*rest?}</code>.</p>';
  }

  const rows = shape
    .map(
      (param, index) =>
        `<tr class="${tone(index)}"><th scope="row"><span class="swatch"></span>${escapeHtml(param.name)}</th><td data-label="What it takes">${escapeHtml(describeParam(param, current.delimiter))}</td><td data-label="Build accepts"><code>${highlightType(buildType(param))}</code></td><td data-label="Match returns"><code>${highlightType(matchType(param, current.arrays ? 'array' : 'string'))}</code></td></tr>`,
    )
    .join('');

  return `<div class="table-scroll"><table class="param-table"><thead><tr><th scope="col">Param</th><th scope="col">What it takes</th><th scope="col">Build accepts</th><th scope="col">Match returns</th></tr></thead><tbody>${rows}</tbody></table></div>`;
};

const renderMatchResult = (
  result: MatchResult | Failure,
  shape: readonly ParamShape[],
  current: State,
): string => {
  if ('message' in result) {
    return renderFailure(result);
  }

  if (!result.match) {
    const constrained = shape.some((param) => param.constraints.length > 0);
    const hint =
      constrained && !current.strict
        ? '<p class="hint">If a constraint rejected a value, turn on strict to see which one.</p>'
        : '';

    return `<p class="verdict verdict-miss">No match</p>${hint}<pre class="raw">${escapeHtml(JSON.stringify(result, null, 2))}</pre>`;
  }

  const prefix =
    result.path !== current.path
      ? `<p class="hint">Matched the start of the path: <code>${escapeHtml(result.path)}</code></p>`
      : '';
  const entries = shape
    .map((param, index) => {
      const value = result.params[param.name];

      return value === undefined
        ? ''
        : `<div class="pair ${tone(index)}"><dt>${escapeHtml(param.name)}</dt><dd><code>${escapeHtml(JSON.stringify(value))}</code></dd></div>`;
    })
    .join('');

  return `<p class="verdict verdict-hit">Matches</p>${prefix}${entries ? `<dl class="pairs">${entries}</dl>` : ''}<pre class="raw">${escapeHtml(JSON.stringify(result, null, 2))}</pre>`;
};

const routeError = (scan: Scan, failure: Failure): string => {
  const detail = scan.error ? `<p>${escapeHtml(scan.error.message)}</p>` : '';

  return `<span class="code-chip">${escapeHtml(failure.code ?? 'error')}</span>${detail}<p class="route-status-detail">${escapeHtml(failure.message)}</p>`;
};

let hashTimer: number | undefined;

const render = (): void => {
  const current = state;
  const scan = scanRoute(current.route);

  mirrorOf(routeInput).innerHTML = `${renderPieces(current.route, scan.pieces)} `;
  renderAnatomy(scan);

  let segments: readonly RouteSegment[] | undefined;
  let matcher: ((path: string) => MatchResult) | undefined;
  let builder: ((values: Record<string, string>) => string) | undefined;
  let failure: Failure | undefined;

  try {
    segments = tokenize(current.route);
    matcher = match(current.route, matchOptions(current)) as (path: string) => MatchResult;
    builder = compile(current.route as string, {
      delimiter: current.delimiter,
      prune: pruneOption(current.prune),
      encode: current.encode,
    }) as (values: Record<string, string>) => string;
  } catch (error) {
    failure = toFailure(error);
  }

  const shape = segments ? params(segments) : scan.params;

  routeInput.setAttribute('aria-invalid', String(failure !== undefined));
  routeStatus.classList.toggle('is-error', failure !== undefined);
  routeStatus.innerHTML = failure
    ? routeError(scan, failure)
    : shape.length
      ? `Reads ${String(shape.length)} ${shape.length === 1 ? 'param' : 'params'}: ${shape.map((param, index) => `<span class="name ${tone(index)}">${escapeHtml(param.name)}</span>`).join(', ')}.`
      : 'A static route: it has no params.';

  if (failure) {
    paramsBox.innerHTML = '<p class="empty">Fix the route to see its params.</p>';
    valuesBox.innerHTML = '';
    renderedSignature = undefined;
  } else {
    paramsBox.innerHTML = renderParamsTable(shape, current);
    renderValueInputs(shape);
  }
  segmentsBox.textContent = segments
    ? JSON.stringify(segments, null, 2)
    : 'Fix the route to see its segments.';

  matchCode.innerHTML = renderMatchCode(current);
  matchTypeBox.innerHTML = segments
    ? objectType(shape, (param) => matchType(param, current.arrays ? 'array' : 'string'), '')
    : 'Fix the route to see its types.';
  buildTypeBox.innerHTML = segments
    ? objectType(shape, buildType, ' | null | undefined')
    : 'Fix the route to see its types.';

  let pathSpans: Span[] | undefined;

  if (matcher && segments) {
    let result: MatchResult | Failure;

    try {
      result = matcher(current.path);
    } catch (error) {
      result = toFailure(error);
    }

    if (!('message' in result) && result.match) {
      const raw = match(current.route, {
        ...matchOptions(current),
        decode: false,
        wildcardFormat: 'string',
        strict: false,
      })(current.path);

      pathSpans = raw.match
        ? locate(segments, raw.params, current.path, current.delimiter, current.sensitive)
        : undefined;
    }

    matchResultBox.innerHTML = renderMatchResult(result, shape, current);
  } else {
    matchResultBox.innerHTML = '<p class="hint">Fix the route to match paths with it.</p>';
  }

  mirrorOf(pathInput).innerHTML = `${renderSpans(current.path, pathSpans)} `;

  const values = buildValues(shape, current);

  buildCode.innerHTML = renderBuildCode(current, values);

  if (builder && segments) {
    try {
      const built = builder(values);
      const probe = match(current.route, {
        delimiter: current.delimiter,
        sensitive: true,
        end: true,
        trailing: true,
      })(built);
      const spans = probe.match
        ? locate(segments, probe.params, built, current.delimiter, true)
        : undefined;

      buildResultBox.innerHTML = `<p class="verdict verdict-hit">Builds</p><output class="built">${renderSpans(built, spans) || '<span class="hint">an empty path</span>'}</output>`;
    } catch (error) {
      buildResultBox.innerHTML = renderFailure(toFailure(error));
    }
  } else {
    buildResultBox.innerHTML = '<p class="hint">Fix the route to build paths with it.</p>';
  }

  window.clearTimeout(hashTimer);
  hashTimer = window.setTimeout(() => {
    history.replaceState(null, '', writeState(current));
  }, 250);
};

const syncControls = (): void => {
  routeInput.value = state.route;
  pathInput.value = state.path;
  delimiterInput.value = state.delimiter;

  document.querySelectorAll<HTMLInputElement>('input[data-option]').forEach((input) => {
    const option = input.dataset['option'] as keyof State;

    input.checked = state[option] === true;
  });

  document.querySelectorAll<HTMLInputElement>('input[name="prune"]').forEach((input) => {
    input.checked = input.value === state.prune;
  });

  renderedSignature = undefined;
};

const update = (change: Partial<State>): void => {
  state = { ...state, ...change };
  render();
};

const singleLine = (input: HTMLTextAreaElement): string => {
  const value = input.value.replace(/[\r\n]/g, '');

  if (value !== input.value) {
    input.value = value;
  }

  return value;
};

routeInput.addEventListener('input', () => {
  update({ route: singleLine(routeInput) });
});

pathInput.addEventListener('input', () => {
  update({ path: singleLine(pathInput) });
});

delimiterInput.addEventListener('input', () => {
  update({ delimiter: delimiterInput.value });
});

for (const input of [routeInput, pathInput]) {
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
    }
  });
}

document.querySelectorAll<HTMLInputElement>('input[data-option]').forEach((input) => {
  input.addEventListener('change', () => {
    update({ [input.dataset['option']!]: input.checked } as Partial<State>);
  });
});

document.querySelectorAll<HTMLInputElement>('input[name="prune"]').forEach((input) => {
  input.addEventListener('change', () => {
    update({ prune: input.value as Prune });
  });
});

valuesBox.addEventListener('input', (event) => {
  const input = event.target as HTMLInputElement;
  const name = input.dataset['param'];

  if (name !== undefined) {
    update({ values: { ...state.values, [name]: input.value } });
  }
});

const exampleList = element<HTMLDivElement>('#examples');

exampleList.innerHTML = examples
  .map(
    (example, index) =>
      `<button type="button" class="example" data-example="${String(index)}">${escapeHtml(example.label)}</button>`,
  )
  .join('');

exampleList.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-example]');
  const example = button ? examples[Number(button.dataset['example'])] : undefined;

  if (!example) {
    return;
  }

  state = {
    ...defaults,
    ...example.options,
    route: example.route,
    path: example.path,
    values: { ...example.values },
  };
  syncControls();
  render();
});

const flash = (button: HTMLButtonElement, text: string): void => {
  const original = button.dataset['label'] ?? button.textContent ?? '';

  button.dataset['label'] = original;
  button.textContent = text;
  window.setTimeout(() => {
    button.textContent = original;
  }, 1600);
};

const copy = async (button: HTMLButtonElement, text: string, done: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
    flash(button, done);
  } catch {
    flash(button, 'Copy failed');
  }
};

copyLink.addEventListener('click', () => {
  history.replaceState(null, '', writeState(state));
  void copy(copyLink, location.href, 'Link copied');
});

document.querySelectorAll<HTMLButtonElement>('[data-copy]').forEach((button) => {
  button.addEventListener('click', () => {
    const target = document.getElementById(button.dataset['copy']!);

    void copy(button, target?.textContent ?? '', 'Copied');
  });
});

window.addEventListener('resize', () => {
  charWidth = 0;
  render();
});

window.addEventListener('hashchange', () => {
  state = readState(location.hash);
  syncControls();
  render();
});

element<HTMLSpanElement>('#version').textContent = `v${version}`;
syncControls();
render();

void document.fonts.ready.then(() => {
  charWidth = 0;
  render();
});
