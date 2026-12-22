import '@fontsource-variable/recursive/mono.css';
import './style.css';
import { compile, match, tokenize, type MatchResult, type RouteSegment } from '@cookbook/pathkit';
import { version } from '../../package.json';
import type { Example, GuideEntry } from './catalog';
import {
  buildType,
  describeConstraint,
  describeParam,
  matchType,
  type ParamShape,
} from './describe';
import { element } from './dom';
import { escapeHtml, renderPieces, renderSpans, tone } from './highlight';
import { locate, type Span } from './locate';
import { scanRoute, type Scan } from './pattern';
import { setupSidebar } from './sidebar';
import { buildCode, matchCode, objectType, pruneOption, resultJson } from './snippets';
import { defaults, maxPaths, readState, writeState, type Prune, type State } from './state';

const routeInput = element<HTMLTextAreaElement>('#route-input');
const routeMirror = element<HTMLElement>('.field-route .field-mirror');
const delimiterInput = element<HTMLInputElement>('#delimiter');
const anatomy = element<HTMLDivElement>('#anatomy');
const routeStatus = element<HTMLParagraphElement>('#route-status');
const explainBox = element<HTMLDivElement>('#explain');
const pathsBox = element<HTMLDivElement>('#paths');
const addPath = element<HTMLButtonElement>('#add-path');
const valuesBox = element<HTMLDivElement>('#values');
const matchResultBox = element<HTMLDivElement>('#match-result');
const buildResultBox = element<HTMLDivElement>('#build-result');
const matchCodeBox = element<HTMLElement>('#match-code');
const buildCodeBox = element<HTMLElement>('#build-code');
const matchTypeBox = element<HTMLElement>('#match-type');
const buildTypeBox = element<HTMLElement>('#build-type');
const segmentsBox = element<HTMLElement>('#segments');
const copyLink = element<HTMLButtonElement>('#copy-link');

interface Failure {
  message: string;
  code?: string;
  param?: string;
}

type Outcome = { result: MatchResult; spans?: Span[] } | { failure: Failure };

const toFailure = (error: unknown): Failure => {
  if (!(error instanceof Error)) {
    return { message: String(error) };
  }

  const { code, param } = error as Error & { code?: unknown; param?: unknown };

  return {
    message: error.message,
    ...(typeof code === 'string' && { code }),
    ...(typeof param === 'string' && { param }),
  };
};

const renderFailure = ({ message, code }: Failure): string =>
  `<div class="failure">${code ? `<span class="code-chip">${escapeHtml(code)}</span>` : ''}<p>${escapeHtml(message)}</p></div>`;

let state: State = readState(location.hash);
let active = 0;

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

let charWidth = 0;

const measureCharWidth = (): number => {
  const probe = document.createElement('span');

  probe.className = 'measure';
  probe.textContent = '0'.repeat(64);
  routeMirror.after(probe);

  const width = probe.getBoundingClientRect().width / 64;

  probe.remove();

  return width;
};

const renderAnatomy = (scan: Scan): void => {
  if (!charWidth) {
    charWidth = measureCharWidth();
  }

  const mirror = getComputedStyle(routeMirror);
  const padding = parseFloat(mirror.paddingLeft);
  const flow =
    parseFloat(mirror.height) - parseFloat(mirror.paddingTop) - parseFloat(mirror.paddingBottom) >
    parseFloat(mirror.lineHeight) * 1.5;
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

  anatomy.querySelectorAll<HTMLElement>('.tag').forEach((tag) => {
    const left = parseFloat(tag.style.left);
    let row = rows.findIndex((end) => end <= left);

    if (row === -1) {
      row = rows.length;
    }

    rows[row] = left + tag.offsetWidth + 12;
    tag.style.setProperty('--row', String(row));
  });

  anatomy.style.setProperty('--rows', String(rows.length));
};

const renderExplain = (shape: readonly ParamShape[], current: State): string =>
  shape.length
    ? `<ul class="explain">${shape
        .map(
          (param, index) =>
            `<li class="${tone(index)}"><span class="explain-name">${escapeHtml(param.name)}</span><span>${escapeHtml(describeParam(param, current.delimiter))}</span></li>`,
        )
        .join('')}</ul>`
    : '<p class="hint">No params: this route matches one exact path. Add one with <code>{name}</code>.</p>';

let renderedRows = -1;

const pathField = (index: number): HTMLTextAreaElement | null =>
  pathsBox.querySelector<HTMLTextAreaElement>(`textarea[data-path="${String(index)}"]`);

const renderPathRows = (): void => {
  const count = state.paths.length;

  if (count === renderedRows) {
    return;
  }

  renderedRows = count;
  pathsBox.innerHTML = state.paths
    .map((_, index) => {
      const number = String(index + 1);
      const remove =
        count > 1
          ? `<button type="button" class="remove" data-remove="${String(index)}" aria-label="Remove path ${number}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2"/></svg></button>`
          : '';

      return `<div class="path-row"><div class="field"><pre class="field-mirror" aria-hidden="true"></pre><textarea rows="1" spellcheck="false" autocomplete="off" autocapitalize="off" data-path="${String(index)}" aria-label="Path ${number}" aria-describedby="path-status-${String(index)}" placeholder="A path to match"></textarea></div><span class="status" id="path-status-${String(index)}"></span>${remove}</div>`;
    })
    .join('');

  state.paths.forEach((path, index) => {
    pathField(index)!.value = path;
  });
  addPath.hidden = count >= maxPaths;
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
      '<p class="hint">This route has no params, so it always builds the same path.</p>';

    return;
  }

  valuesBox.innerHTML = shape
    .map((param, index) => {
      const id = `value-${String(index)}`;
      const hint = param.optional ? 'Leave empty to leave it out' : '';

      return `<div class="value ${tone(index)}"><label for="${id}"><span class="value-name">${escapeHtml(param.name)}</span>${param.optional ? '<span class="value-note">optional</span>' : ''}</label><input id="${id}" type="text" spellcheck="false" autocomplete="off" data-param="${escapeHtml(param.name)}" placeholder="${hint}" /></div>`;
    })
    .join('');

  valuesBox.querySelectorAll<HTMLInputElement>('input[data-param]').forEach((input) => {
    input.value = state.values[input.dataset['param']!] ?? '';
  });
};

const statusOf = (outcome: Outcome | undefined): [string, string] => {
  if (!outcome) {
    return ['', ''];
  }

  if ('failure' in outcome) {
    return ['Error', 'is-error'];
  }

  return outcome.result.match ? ['Match', 'is-hit'] : ['No match', 'is-miss'];
};

const renderMatchResult = (
  outcome: Outcome,
  shape: readonly ParamShape[],
  current: State,
): string => {
  const path = current.paths[active] ?? '';
  const title = `<p class="result-title">Result for <code>${escapeHtml(path) || 'an empty path'}</code></p>`;

  if ('failure' in outcome) {
    return title + renderFailure(outcome.failure);
  }

  const { result } = outcome;
  const notes: string[] = [];

  if (result.match && result.path !== path) {
    notes.push(`Matched the start of the path: <code>${escapeHtml(result.path)}</code>`);
  }

  if (!result.match && !current.strict && shape.some((param) => param.constraints.length > 0)) {
    notes.push('If a constraint rejected a value, turn on strict to see which one.');
  }

  return `${title}<pre class="json"><code>${resultJson(result, shape)}</code></pre>${notes.map((note) => `<p class="hint">${note}</p>`).join('')}`;
};

let hashTimer: number | undefined;

const render = (): void => {
  const current = state;
  const scan = scanRoute(current.route);

  routeMirror.innerHTML = `${renderPieces(current.route, scan.pieces)} `;
  renderAnatomy(scan);

  let segments: readonly RouteSegment[] | undefined;
  let matcher: ((path: string) => MatchResult) | undefined;
  let locator: ((path: string) => MatchResult) | undefined;
  let builder: ((values: Record<string, string>) => string) | undefined;
  let failure: Failure | undefined;

  try {
    segments = tokenize(current.route);
    matcher = match(current.route, matchOptions(current)) as (path: string) => MatchResult;
    locator = match(current.route, {
      ...matchOptions(current),
      decode: false,
      wildcardFormat: 'string',
      strict: false,
    }) as (path: string) => MatchResult;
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
    ? `<span class="code-chip">${escapeHtml(failure.code ?? 'error')}</span>${scan.error ? `<p>${escapeHtml(scan.error.message)}</p>` : ''}<p class="route-status-detail">${escapeHtml(failure.message)}</p>`
    : '';
  explainBox.innerHTML = failure ? '' : renderExplain(shape, current);

  renderPathRows();

  const outcomes = current.paths.map((path): Outcome | undefined => {
    if (!matcher || !locator || !segments) {
      return undefined;
    }

    try {
      const result = matcher(path);
      const raw = result.match ? locator(path) : undefined;

      return {
        result,
        ...(raw?.match && {
          spans: locate(segments, raw.params, path, current.delimiter, current.sensitive),
        }),
      };
    } catch (error) {
      return { failure: toFailure(error) };
    }
  });

  pathsBox.querySelectorAll<HTMLElement>('.path-row').forEach((row, index) => {
    const outcome = outcomes[index];
    const [label, className] = statusOf(outcome);
    const status = row.querySelector<HTMLElement>('.status')!;

    row.classList.toggle('is-active', index === active);
    row.querySelector<HTMLElement>('.field-mirror')!.innerHTML =
      `${renderSpans(current.paths[index] ?? '', outcome && 'result' in outcome ? outcome.spans : undefined)} `;
    status.className = `status ${className}`;
    status.textContent = label;
  });

  const outcome = outcomes[active];

  matchResultBox.innerHTML = outcome
    ? renderMatchResult(outcome, shape, current)
    : '<p class="hint">Fix the route to match paths with it.</p>';

  const values = buildValues(shape, current);
  let invalidParam: string | undefined;

  if (failure) {
    valuesBox.innerHTML = '';
    renderedSignature = undefined;
  } else {
    renderValueInputs(shape);
  }

  if (builder && segments) {
    try {
      const built = builder(values);
      const probe = match(current.route, { delimiter: current.delimiter, sensitive: true })(built);
      const spans = probe.match
        ? locate(segments, probe.params, built, current.delimiter, true)
        : undefined;

      buildResultBox.innerHTML = `<p class="result-title">Result</p><output class="built">${renderSpans(built, spans) || '<span class="hint">An empty path</span>'}</output>`;
    } catch (error) {
      const buildFailure = toFailure(error);

      invalidParam = buildFailure.param;
      buildResultBox.innerHTML = `<p class="result-title">Result</p>${renderFailure(buildFailure)}`;
    }
  } else {
    buildResultBox.innerHTML = '<p class="hint">Fix the route to build paths with it.</p>';
  }

  valuesBox.querySelectorAll<HTMLInputElement>('input[data-param]').forEach((input) => {
    const invalid = input.dataset['param'] === invalidParam;

    input.classList.toggle('is-invalid', invalid);
    input.setAttribute('aria-invalid', String(invalid));
  });

  matchCodeBox.innerHTML = matchCode(current);
  buildCodeBox.innerHTML = buildCode(current, values);

  const typeMissing = 'Fix the route to see its types.';

  matchTypeBox.innerHTML = segments
    ? objectType(shape, (param) => matchType(param, current.arrays ? 'array' : 'string'), '')
    : typeMissing;
  buildTypeBox.innerHTML = segments
    ? objectType(shape, buildType, ' | null | undefined')
    : typeMissing;
  segmentsBox.textContent = segments
    ? JSON.stringify(segments, null, 2)
    : 'Fix the route to see its segments.';

  sidebar.markCurrent(current.route);

  window.clearTimeout(hashTimer);
  hashTimer = window.setTimeout(() => {
    history.replaceState(null, '', writeState(current));
  }, 250);
};

const syncControls = (): void => {
  routeInput.value = state.route;
  delimiterInput.value = state.delimiter;

  document.querySelectorAll<HTMLInputElement>('input[data-option]').forEach((input) => {
    input.checked = state[input.dataset['option'] as keyof State] === true;
  });

  document.querySelectorAll<HTMLInputElement>('input[name="prune"]').forEach((input) => {
    input.checked = input.value === state.prune;
  });

  active = Math.min(active, state.paths.length - 1);
  renderedRows = -1;
  renderedSignature = undefined;
};

const update = (change: Partial<State>): void => {
  state = { ...state, ...change };
  render();
};

const singleLine = (field: HTMLTextAreaElement): string => {
  const value = field.value.replace(/[\r\n]/g, '');

  if (value !== field.value) {
    field.value = value;
  }

  return value;
};

const loadExample = (example: Example): void => {
  state = {
    ...defaults,
    ...example.options,
    route: example.route,
    paths: [...example.paths],
    values: { ...example.values },
  };
  active = 0;
  syncControls();
  render();
};

const freshName = (taken: ReadonlySet<string>): string => {
  let name = 'name';

  for (let suffix = 2; taken.has(name); suffix++) {
    name = `name${String(suffix)}`;
  }

  return name;
};

// A constraint joins the param under the cursor. Anything else becomes a new param, with its name
// selected, after a delimiter when it would otherwise run into the text before it.
const insertIntoRoute = (entry: GuideEntry): void => {
  const route = routeInput.value;
  const scanned = scanRoute(route).params;
  const { selectionStart: start, selectionEnd: end } = routeInput;
  const param = entry.constraint
    ? scanned.find((item) => start > item.start && start < item.end)
    : undefined;

  if (param) {
    const close = route[param.end - 2] === '?' ? param.end - 2 : param.end - 1;

    routeInput.setRangeText(`:${entry.insert}`, close, close, 'end');
  } else {
    const name = freshName(new Set(scanned.map((item) => item.name)));
    const template = entry.constraint ? `{name:${entry.insert}}` : entry.insert;
    const { delimiter } = state;
    const before = route.slice(0, start);
    const prefix =
      delimiter &&
      before &&
      !before.endsWith(delimiter) &&
      (end === route.length || route.startsWith(delimiter, end))
        ? delimiter
        : '';
    const at = start + prefix.length + template.indexOf('name');

    routeInput.setRangeText(prefix + template.replace('name', name), start, end);
    routeInput.setSelectionRange(at, at + name.length);
  }

  routeInput.focus();
  update({ route: routeInput.value });
};

const sidebar = setupSidebar({ onExample: loadExample, onInsert: insertIntoRoute });

routeInput.addEventListener('input', () => {
  update({ route: singleLine(routeInput) });
});

delimiterInput.addEventListener('input', () => {
  update({ delimiter: delimiterInput.value });
});

const keepOneLine = (event: KeyboardEvent): void => {
  if (event.key === 'Enter' && event.target instanceof HTMLTextAreaElement) {
    event.preventDefault();
  }
};

routeInput.addEventListener('keydown', keepOneLine);
pathsBox.addEventListener('keydown', keepOneLine);

pathsBox.addEventListener('input', (event) => {
  const field = event.target as HTMLTextAreaElement;
  const paths = [...state.paths];

  paths[Number(field.dataset['path'])] = singleLine(field);
  update({ paths });
});

pathsBox.addEventListener('focusin', (event) => {
  const index = Number((event.target as HTMLElement).dataset['path']);

  if (!Number.isNaN(index) && index !== active) {
    active = index;
    render();
  }
});

pathsBox.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-remove]');

  if (!button) {
    return;
  }

  const index = Number(button.dataset['remove']);
  const paths = state.paths.filter((_, position) => position !== index);

  active = Math.min(index, paths.length - 1);
  update({ paths });
  pathField(active)?.focus();
});

addPath.addEventListener('click', () => {
  active = state.paths.length;
  update({ paths: [...state.paths, ''] });
  pathField(active)?.focus();
});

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
    void copy(
      button,
      document.getElementById(button.dataset['copy']!)?.textContent ?? '',
      'Copied',
    );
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
