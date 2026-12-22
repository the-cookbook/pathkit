import type { State } from './state';

interface Example {
  label: string;
  route: string;
  paths: string[];
  values: Record<string, string>;
  options?: Partial<Omit<State, 'route' | 'paths' | 'values'>>;
}

interface ExampleGroup {
  title: string;
  examples: readonly Example[];
}

interface GuideEntry {
  insert: string;
  meaning: string;
  constraint?: boolean;
}

interface GuideGroup {
  title: string;
  entries: readonly GuideEntry[];
}

const exampleGroups: readonly ExampleGroup[] = [
  {
    title: 'Params',
    examples: [
      {
        label: 'Typed params',
        route: '/users/{id:int}/{role:list(admin|member)}',
        paths: ['/users/42/admin', '/users/abc/admin', '/users/42/guest'],
        values: { id: '42', role: 'admin' },
      },
      {
        label: 'Optional param',
        route: '/search/{type:list(view|expanded|details)}/{page:int?}',
        paths: ['/search/view', '/search/view/2', '/search/view/two'],
        values: { type: 'expanded', page: '2' },
      },
      {
        label: 'Wildcard',
        route: '/files/{*path}',
        paths: ['/files/docs/guides/readme.md', '/files/', '/files'],
        values: { path: 'docs/guides/readme.md' },
      },
      {
        label: 'Optional wildcard',
        route: '/docs/{*page?}',
        paths: ['/docs', '/docs/guides/matching'],
        values: { page: 'guides/matching' },
      },
      {
        label: 'Several params in a segment',
        route: '/{name}-{version}.{ext}',
        paths: ['/pathkit-2.0.1.tgz', '/pathkit.tgz'],
        values: { name: 'pathkit', version: '2.0.1', ext: 'tgz' },
      },
    ],
  },
  {
    title: 'Constraints',
    examples: [
      {
        label: 'Ranges and patterns',
        route: '/blog/{year:int}/{month:int:range(1,12)}/{slug:regex([a-z0-9-]+)}',
        paths: [
          '/blog/2026/12/route-patterns',
          '/blog/2026/13/route-patterns',
          '/blog/2026/12/Route_Patterns',
        ],
        values: { year: '2026', month: '12', slug: 'route-patterns' },
      },
      {
        label: 'Prices',
        route: '/products/{price:decimal:min(1):max(10)}',
        paths: ['/products/9.99', '/products/0.5', '/products/12'],
        values: { price: '4.50' },
      },
      {
        label: 'UUID',
        route: '/users/{id:uuid}',
        paths: ['/users/123e4567-e89b-12d3-a456-426614174000', '/users/42'],
        values: { id: '123e4567-e89b-12d3-a456-426614174000' },
      },
      {
        label: 'Hex with a length',
        route: '/orders/{id:hex:length(24)}',
        paths: ['/orders/507f1f77bcf86cd799439011', '/orders/507f1f77'],
        values: { id: '507f1f77bcf86cd799439011' },
      },
      {
        label: 'Text length',
        route: '/posts/{slug:minlength(3):maxlength(20)}',
        paths: ['/posts/hello-world', '/posts/hi'],
        values: { slug: 'hello-world' },
      },
    ],
  },
  {
    title: 'Options',
    examples: [
      {
        label: 'Prefix match',
        route: '/api/{version:list(v1|v2)}',
        paths: ['/api/v2/users/42', '/api/v3/users'],
        values: { version: 'v1' },
        options: { end: false },
      },
      {
        label: 'Encoded values',
        route: '/search/{query}',
        paths: ['/search/route%20patterns', '/search/caf%C3%A9'],
        values: { query: 'route patterns & more' },
        options: { decode: true, encode: true },
      },
      {
        label: 'Dot delimiter',
        route: 'events.{topic}.{*rest?}',
        paths: ['events.orders.created.eu', 'events.orders', 'events'],
        values: { topic: 'orders', rest: 'created.eu' },
        options: { delimiter: '.' },
      },
    ],
  },
];

const guideGroups: readonly GuideGroup[] = [
  {
    title: 'Params',
    entries: [
      { insert: '{name}', meaning: 'One segment, up to the next delimiter.' },
      { insert: '{name?}', meaning: 'Optional. The delimiter before it is optional too.' },
      { insert: '{*name}', meaning: 'Wildcard. Any text, delimiters included.' },
      { insert: '{*name?}', meaning: 'Optional wildcard.' },
    ],
  },
  {
    title: 'Value types',
    entries: [
      { insert: 'int', meaning: 'An integer, such as 42 or -7.', constraint: true },
      {
        insert: 'decimal',
        meaning: 'A number with an optional fraction, such as 9.99.',
        constraint: true,
      },
      { insert: 'uuid', meaning: 'A hyphenated UUID of any version.', constraint: true },
      { insert: 'hex', meaning: 'Hexadecimal digits, in either case.', constraint: true },
    ],
  },
  {
    title: 'Numbers',
    entries: [
      { insert: 'min(1)', meaning: 'A number of at least 1.', constraint: true },
      { insert: 'max(10)', meaning: 'A number of at most 10.', constraint: true },
      { insert: 'range(1,100)', meaning: 'A number from 1 to 100.', constraint: true },
    ],
  },
  {
    title: 'Length',
    entries: [
      { insert: 'length(24)', meaning: 'Exactly 24 characters.', constraint: true },
      { insert: 'minlength(3)', meaning: 'At least 3 characters.', constraint: true },
      { insert: 'maxlength(50)', meaning: 'At most 50 characters.', constraint: true },
    ],
  },
  {
    title: 'Patterns',
    entries: [
      { insert: 'list(a|b|c)', meaning: 'One of the listed values, exactly.', constraint: true },
      {
        insert: 'regex([a-z0-9-]+)',
        meaning: 'Text that matches a regular expression, written without slashes.',
        constraint: true,
      },
    ],
  },
];

const examples: readonly Example[] = exampleGroups.flatMap((group) => group.examples);

export { exampleGroups, examples, guideGroups };
export type { Example, GuideEntry };
