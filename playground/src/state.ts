import { examples } from './catalog';

type Prune = 'all' | 'duplication' | 'trailing' | 'off';

interface State {
  route: string;
  delimiter: string;
  paths: string[];
  values: Record<string, string>;
  sensitive: boolean;
  end: boolean;
  trailing: boolean;
  strict: boolean;
  decode: boolean;
  arrays: boolean;
  prune: Prune;
  encode: boolean;
}

const maxPaths = 8;

const defaults: State = {
  route: examples[0]!.route,
  delimiter: '/',
  paths: examples[0]!.paths,
  values: examples[0]!.values,
  sensitive: false,
  end: true,
  trailing: true,
  strict: false,
  decode: false,
  arrays: false,
  prune: 'all',
  encode: false,
};

const flags = ['sensitive', 'end', 'trailing', 'strict', 'decode', 'arrays', 'encode'] as const;
const prunes: readonly Prune[] = ['all', 'duplication', 'trailing', 'off'];

const readValues = (json: string | null): Record<string, string> => {
  const values: Record<string, string> = {};

  try {
    const parsed: unknown = JSON.parse(json ?? '{}');

    if (parsed && typeof parsed === 'object') {
      for (const [name, value] of Object.entries(parsed)) {
        if (typeof value === 'string') {
          values[name] = value;
        }
      }
    }
  } catch {
    return {};
  }

  return values;
};

const readState = (hash: string): State => {
  const query = new URLSearchParams(hash.replace(/^#/, ''));
  const route = query.get('route');

  if (route === null) {
    return { ...defaults, paths: [...defaults.paths], values: { ...defaults.values } };
  }

  const paths = query.getAll('path').slice(0, maxPaths);
  const state: State = {
    ...defaults,
    route,
    delimiter: query.get('delimiter') ?? defaults.delimiter,
    paths: paths.length ? paths : [''],
    values: readValues(query.get('values')),
  };

  for (const flag of flags) {
    const value = query.get(flag);

    if (value === '1' || value === '0') {
      state[flag] = value === '1';
    }
  }

  const prune = query.get('prune');

  if (prunes.includes(prune as Prune)) {
    state.prune = prune as Prune;
  }

  return state;
};

const writeState = (state: State): string => {
  const query = new URLSearchParams();

  query.set('route', state.route);

  for (const path of state.paths) {
    query.append('path', path);
  }

  if (state.delimiter !== defaults.delimiter) {
    query.set('delimiter', state.delimiter);
  }

  if (Object.keys(state.values).length) {
    query.set('values', JSON.stringify(state.values));
  }

  for (const flag of flags) {
    if (state[flag] !== defaults[flag]) {
      query.set(flag, state[flag] ? '1' : '0');
    }
  }

  if (state.prune !== defaults.prune) {
    query.set('prune', state.prune);
  }

  return `#${query.toString()}`;
};

export { defaults, maxPaths, readState, writeState };
export type { Prune, State };
