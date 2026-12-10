import lexer from './lexer';
import Parser from './parser';
import { PathKitError } from './errors';
import type { RouteSegment } from './contracts';

const tokenize = (route: string): readonly RouteSegment[] => {
  const tokens = lexer(route);
  const parser = new Parser(tokens, route);

  try {
    return parser.parseAST();
  } catch (e) {
    throw new PathKitError(
      `[Tokenize] Invalid route pattern: ${(e as Error).message}`,
      'invalid-pattern',
    );
  }
};

export default tokenize;
