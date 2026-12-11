type TypeOrArray<T> = T | T[];

interface LiteralSegment {
  type: 'literal';
  value?: string;
}

interface ParameterSegment {
  type: 'parameter';
  name: string;
  value?: string;
  wildcard: boolean;
  optional: boolean;
  constraints: readonly Constraint[];
}

type RouteSegment = LiteralSegment | ParameterSegment;

type TokenType =
  | 'Literal'
  | 'OpenBrace'
  | 'CloseBrace'
  | 'Colon'
  | 'QuestionMark'
  | 'Asterisk'
  | 'Identifier'
  | 'Comma'
  | 'LeftParen'
  | 'RightParen'
  | 'EscapedChar'
  | 'EndOfInput';

interface Token {
  type: TokenType;
  value?: string;
  position: number;
}

interface Constraint {
  type: string;
  params: string;
}

type ConstraintTest = (value: string | number | boolean | undefined) => boolean;

interface ConstraintValidation {
  (paramName: string, value: string | number | boolean | undefined, params: string): void;

  // eslint-disable-next-line  @typescript-eslint/no-invalid-void-type
  verify(this: void, paramName: string, params: string): void;

  // eslint-disable-next-line  @typescript-eslint/no-invalid-void-type
  toRegExp(this: void, params: string): string;

  // For params that pass `verify`, the test must be true exactly when the call would not throw.
  // eslint-disable-next-line  @typescript-eslint/no-invalid-void-type
  prepare?(this: void, params: string): ConstraintTest;
}

type MatchedParam = Record<string, string | string[] | null | undefined>;

type ConstraintMap = Readonly<Record<string, ConstraintValidation>>;

interface ConstraintOptions {
  constraints?: ConstraintMap | undefined;
}

export type {
  ConstraintMap,
  ConstraintOptions,
  TypeOrArray,
  RouteSegment,
  LiteralSegment,
  ParameterSegment,
  TokenType,
  Token,
  Constraint,
  ConstraintTest,
  ConstraintValidation,
  MatchedParam,
};
