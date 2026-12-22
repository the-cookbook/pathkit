type Role =
  | 'text'
  | 'escape'
  | 'brace'
  | 'wildcard'
  | 'name'
  | 'colon'
  | 'constraint'
  | 'paren'
  | 'args'
  | 'optional'
  | 'invalid';

interface Piece {
  role: Role;
  start: number;
  end: number;
  param?: number;
}

interface ScannedConstraint {
  type: string;
  params: string;
  start: number;
  end: number;
}

interface ScannedParam {
  name: string;
  start: number;
  end: number;
  wildcard: boolean;
  optional: boolean;
  constraints: ScannedConstraint[];
}

interface Scan {
  pieces: Piece[];
  params: ScannedParam[];
  error?: { at: number; message: string };
}

const special = new Set(['{', '}', ':', '?', '*', ',', '(', ')', '\\']);

class ScanError extends Error {
  constructor(
    message: string,
    readonly at: number,
  ) {
    super(message);
  }
}

// Follows pathkit's lexer and parser closely enough to place every character of a route; pathkit
// itself stays the judge of whether the route is valid.
const scanRoute = (route: string): Scan => {
  const pieces: Piece[] = [];
  const params: ScannedParam[] = [];
  const names = new Set<string>();
  let i = 0;

  const push = (role: Role, start: number, end: number, param?: number): void => {
    if (end > start) {
      pieces.push(param === undefined ? { role, start, end } : { role, start, end, param });
    }
  };

  const readIdentifier = (): string => {
    const start = i;

    while (i < route.length && !special.has(route[i]!)) {
      i += 1;
    }

    return route.slice(start, i);
  };

  const scanParam = (): void => {
    const start = i;
    const index = params.length;
    const constraints: ScannedConstraint[] = [];
    let wildcard = false;
    let optional = false;

    push('brace', i, i + 1, index);
    i += 1;

    if (route[i] === '*') {
      wildcard = true;
      push('wildcard', i, i + 1, index);
      i += 1;
    }

    const nameStart = i;
    const name = readIdentifier();

    if (!name) {
      throw new ScanError('Add a parameter name after "{".', nameStart);
    }

    if (names.has(name)) {
      throw new ScanError(`"${name}" is already used by another parameter.`, nameStart);
    }

    names.add(name);
    push('name', nameStart, i, index);

    while (route[i] === ':') {
      const constraintStart = i;

      push('colon', i, i + 1, index);
      i += 1;

      const typeStart = i;
      const type = readIdentifier();

      if (!type) {
        throw new ScanError('Add a constraint name after ":".', typeStart);
      }

      push('constraint', typeStart, i, index);

      let args = '';

      if (route[i] === '(') {
        push('paren', i, i + 1, index);
        i += 1;

        const argsStart = i;
        let depth = 1;

        while (i < route.length) {
          const char = route[i];

          if (char === '\\') {
            if (i + 1 >= route.length) {
              throw new ScanError('Add a character after "\\".', i);
            }

            i += 2;
            continue;
          }

          if (char === '(') {
            depth += 1;
          } else if (char === ')') {
            depth -= 1;

            if (depth === 0) {
              break;
            }
          }

          i += 1;
        }

        if (depth !== 0) {
          throw new ScanError('Close the constraint arguments with ")".', argsStart - 1);
        }

        push('args', argsStart, i, index);
        args = route.slice(argsStart, i).trim();
        push('paren', i, i + 1, index);
        i += 1;
      }

      constraints.push({ type, params: args, start: constraintStart, end: i });
    }

    if (route[i] === '?') {
      optional = true;
      push('optional', i, i + 1, index);
      i += 1;
    }

    if (route[i] !== '}') {
      throw new ScanError('Close the parameter with "}".', i);
    }

    push('brace', i, i + 1, index);
    i += 1;
    params.push({ name, start, end: i, wildcard, optional, constraints });
  };

  try {
    while (i < route.length) {
      const char = route[i];

      if (char === '{') {
        scanParam();
        continue;
      }

      if (char === '\\') {
        if (i + 1 >= route.length) {
          throw new ScanError('Add a character after "\\".', i);
        }

        push('escape', i, i + 2);
        i += 2;
        continue;
      }

      const start = i;

      while (i < route.length && route[i] !== '{' && route[i] !== '\\') {
        i += 1;
      }

      push('text', start, i);
    }
  } catch (error) {
    if (!(error instanceof ScanError)) {
      throw error;
    }

    push('invalid', pieces.at(-1)?.end ?? 0, route.length);

    return {
      pieces,
      params,
      error: { at: Math.min(error.at, route.length), message: error.message },
    };
  }

  return { pieces, params };
};

export { scanRoute };
export type { Piece, Role, Scan, ScannedParam, ScannedConstraint };
