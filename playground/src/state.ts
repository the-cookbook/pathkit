type Prune = 'all' | 'duplication' | 'trailing' | 'off';

interface State {
  route: string;
  delimiter: string;
  path: string;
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

interface Example {
  label: string;
  route: string;
  path: string;
  values: Record<string, string>;
  options?: Partial<Omit<State, 'route' | 'path' | 'values'>>;
}

const examples: readonly Example[] = [
  {
    label: 'Typed params',
    route: '/users/{id:int}/{role:list(admin|member)}',
    path: '/users/42/admin',
    values: { id: '42', role: 'admin' },
  },
  {
    label: 'Optional param',
    route: '/search/{type:list(view|expanded|details)}/{page:int?}',
    path: '/search/view',
    values: { type: 'expanded', page: '2' },
  },
  {
    label: 'Wildcard',
    route: '/files/{*path}',
    path: '/files/docs/guides/readme.md',
    values: { path: 'docs/guides/readme.md' },
  },
  {
    label: 'Ranges and patterns',
    route: '/blog/{year:int}/{month:int:range(1,12)}/{slug:regex([a-z0-9-]+)}',
    path: '/blog/2026/12/route-patterns',
    values: { year: '2026', month: '12', slug: 'route-patterns' },
  },
  {
    label: 'Prices',
    route: '/products/{price:decimal:min(1):max(10)}',
    path: '/products/9.99',
    values: { price: '4.50' },
  },
  {
    label: 'Several params in a segment',
    route: '/{name}-{version}.{ext}',
    path: '/pathkit-2.0.1.tgz',
    values: { name: 'pathkit', version: '2.0.1', ext: 'tgz' },
  },
  {
    label: 'Optional wildcard',
    route: '/docs/{*page?}',
    path: '/docs',
    values: { page: 'guides/matching' },
  },
  {
    label: 'UUID',
    route: '/users/{id:uuid}',
    path: '/users/123e4567-e89b-12d3-a456-426614174000',
    values: { id: '123e4567-e89b-12d3-a456-426614174000' },
  },
  {
    label: 'Hex with a length',
    route: '/orders/{id:hex:length(24)}',
    path: '/orders/507f1f77bcf86cd799439011',
    values: { id: '507f1f77bcf86cd799439011' },
  },
  {
    label: 'Prefix match',
    route: '/api/{version:list(v1|v2)}',
    path: '/api/v2/users/42',
    values: { version: 'v1' },
    options: { end: false },
  },
  {
    label: 'Encoded values',
    route: '/search/{query}',
    path: '/search/route%20patterns',
    values: { query: 'route patterns & more' },
    options: { decode: true, encode: true },
  },
  {
    label: 'Dot delimiter',
    route: 'events.{topic}.{*rest?}',
    path: 'events.orders.created.eu',
    values: { topic: 'orders', rest: 'created.eu' },
    options: { delimiter: '.' },
  },
];

const defaults: State = {
  route: examples[0]!.route,
  delimiter: '/',
  path: examples[0]!.path,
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

const readState = (hash: string): State => {
  const query = new URLSearchParams(hash.replace(/^#/, ''));
  const state: State = { ...defaults, values: { ...defaults.values } };
  const route = query.get('route');

  if (route === null) {
    return state;
  }

  state.route = route;
  state.path = query.get('path') ?? '';
  state.delimiter = query.get('delimiter') ?? defaults.delimiter;
  state.values = {};

  try {
    const values: unknown = JSON.parse(query.get('values') ?? '{}');

    if (values && typeof values === 'object') {
      for (const [name, value] of Object.entries(values)) {
        if (typeof value === 'string') {
          state.values[name] = value;
        }
      }
    }
  } catch {
    state.values = {};
  }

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
  query.set('path', state.path);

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

export { defaults, examples, readState, writeState };
export type { Example, Prune, State };
