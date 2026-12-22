import type { MatchedParam, RouteSegment } from '@cookbook/pathkit';

interface Span {
  param: number;
  start: number;
  end: number;
}

const same = (left: string, right: string, sensitive: boolean): boolean =>
  sensitive ? left === right : left.toLowerCase() === right.toLowerCase();

// Walks the route over a matched path to find where each raw value sits. A delimiter right before an
// optional param that is absent is left out of the path with it, as the match regex does.
const locate = (
  segments: readonly RouteSegment[],
  values: MatchedParam,
  path: string,
  delimiter: string,
  sensitive: boolean,
): Span[] | undefined => {
  const spans: Span[] = [];
  let position = 0;
  let param = 0;

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;

    if (segment.type === 'literal') {
      let text = segment.value ?? '';
      const next = segments[i + 1];

      if (
        next?.type === 'parameter' &&
        next.optional &&
        values[next.name] === undefined &&
        delimiter &&
        text.endsWith(delimiter)
      ) {
        text = text.slice(0, -delimiter.length);
      }

      if (!same(path.slice(position, position + text.length), text, sensitive)) {
        return undefined;
      }

      position += text.length;
      continue;
    }

    const value = values[segment.name];

    if (typeof value === 'string') {
      if (path.slice(position, position + value.length) !== value) {
        return undefined;
      }

      spans.push({ param, start: position, end: position + value.length });
      position += value.length;
    }

    param += 1;
  }

  return spans;
};

export { locate };
export type { Span };
