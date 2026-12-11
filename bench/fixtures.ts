export const longSegments = Array.from({ length: 50 }, (_, index) => `segment-${String(index)}`);

export const longPath = `/files/${longSegments.join('/')}`;

interface MatchLike {
  path?: string;
  params?: Record<string, unknown> | null;
}

const normalize = (result: unknown): unknown => {
  const { path, params } = (result ?? {}) as MatchLike;

  if (!params) {
    return false;
  }

  return {
    path,
    params: Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined)),
  };
};

export const assertEquivalent = (scenario: string, pathkit: unknown, other: unknown): void => {
  const expected = JSON.stringify(normalize(other));
  const actual = JSON.stringify(normalize(pathkit));

  if (actual !== expected) {
    throw new Error(`Benchmark "${scenario}" is not equivalent: ${actual} !== ${expected}`);
  }
};

export const assertSameOutput = (scenario: string, pathkit: string, other: string): void => {
  if (pathkit !== other) {
    throw new Error(`Benchmark "${scenario}" is not equivalent: ${pathkit} !== ${other}`);
  }
};
