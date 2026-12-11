export const typeOf = (value: unknown): string => {
  const type = typeof value;

  if (type !== 'object' && type !== 'function') {
    return type;
  }

  const match = /\s([A-Za-z0-9]+)/.exec(Object.prototype.toString.call(value));

  return match?.[1]?.toLowerCase() ?? 'unknown';
};
