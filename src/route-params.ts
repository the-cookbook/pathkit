import type { CompileParams } from './compile';
import type { Constraint, ConstraintValidation, MatchedParam, ParameterSegment } from './contracts';
import type { WildcardFormat } from './match';

type RouteParam = Pick<ParameterSegment, 'name' | 'optional' | 'wildcard' | 'constraints'>;

type Scalar = string | number | boolean;

type NumericConstraint = 'int' | 'decimal' | 'min' | 'max' | 'range';

// The lexer's token characters, and the characters `String.prototype.trim` removes.
type Special = '{' | '}' | ':' | '?' | '*' | ',' | '(' | ')' | '\\';
type Whitespace =
  | '\t'
  | '\n'
  | '\v'
  | '\f'
  | '\r'
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | ' '
  | '　'
  | '﻿';

type Trim<Text extends string> = Text extends `${Whitespace}${infer Rest}`
  ? Trim<Rest>
  : Text extends `${infer Rest}${Whitespace}`
    ? Trim<Rest>
    : Text;

type EndsWithEscape<Text extends string> = Text extends `${infer Rest}\\`
  ? EndsWithEscape<Rest> extends true
    ? false
    : true
  : false;

type ReadIdentifier<
  Text extends string,
  Name extends string = '',
> = Text extends `${infer Char}${infer Rest}`
  ? Char extends Special
    ? [Name, Text]
    : ReadIdentifier<Rest, `${Name}${Char}`>
  : [Name, Text];

// Reads up to the `)` that closes a constraint, counting parentheses like the parser; an escape pair
// never counts.
type ReadArgs<
  Text extends string,
  Depth extends 0[] = [],
  Args extends string = '',
> = Text extends `${infer Char}${infer Rest}`
  ? Char extends '\\'
    ? Rest extends `${infer Escaped}${infer After}`
      ? ReadArgs<After, Depth, `${Args}${Char}${Escaped}`>
      : never
    : Char extends '('
      ? ReadArgs<Rest, [...Depth, 0], `${Args}${Char}`>
      : Char extends ')'
        ? Depth extends [0, ...infer Outer extends 0[]]
          ? ReadArgs<Rest, Outer, `${Args}${Char}`>
          : [Args, Rest]
        : ReadArgs<Rest, Depth, `${Args}${Char}`>
  : never;

type ReadConstraintArgs<Text extends string> = Text extends `${infer Args})${infer Rest}`
  ? Args extends `${string}${'(' | '\\'}${string}`
    ? ReadArgs<Text>
    : [Args, Rest]
  : never;

type ParseRoute<
  Route extends string,
  Params extends readonly RouteParam[] = [],
> = Route extends `${infer Literal}{${infer Rest}`
  ? EndsWithEscape<Literal> extends true
    ? ParseRoute<Rest, Params>
    : Rest extends `*${infer Name}`
      ? ParseName<Name, true, Params>
      : ParseName<Rest, false, Params>
  : EndsWithEscape<Route> extends true
    ? never
    : Params;

type ParseName<
  Text extends string,
  Wildcard extends boolean,
  Params extends readonly RouteParam[],
> =
  ReadIdentifier<Text> extends [infer Name extends string, infer Rest extends string]
    ? Name extends '' | Params[number]['name']
      ? never
      : ParseConstraints<Rest, Name, Wildcard, [], Params>
    : never;

type ParseConstraints<
  Text extends string,
  Name extends string,
  Wildcard extends boolean,
  Constraints extends readonly Constraint[],
  Params extends readonly RouteParam[],
> = Text extends `:${infer Rest}`
  ? ReadIdentifier<Rest> extends [infer Type extends string, infer After extends string]
    ? Type extends ''
      ? never
      : After extends `(${infer Args}`
        ? ReadConstraintArgs<Args> extends [infer Value extends string, infer Next extends string]
          ? ParseConstraints<
              Next,
              Name,
              Wildcard,
              [...Constraints, { type: Type; params: Trim<Value> }],
              Params
            >
          : never
        : ParseConstraints<
            After,
            Name,
            Wildcard,
            [...Constraints, { type: Type; params: '' }],
            Params
          >
    : never
  : Text extends `?}${infer Rest}`
    ? ParseRoute<
        Rest,
        [...Params, { name: Name; optional: true; wildcard: Wildcard; constraints: Constraints }]
      >
    : Text extends `}${infer Rest}`
      ? ParseRoute<
          Rest,
          [...Params, { name: Name; optional: false; wildcard: Wildcard; constraints: Constraints }]
        >
      : never;

/** The params a route declares, in order, or `never` when the route is not a valid pattern. */
type RouteParams<Route extends string> = string extends Route ? RouteParam[] : ParseRoute<Route>;

type ListValues<
  Text extends string,
  Values extends string = never,
> = Text extends `${infer Value}|${infer Rest}` ? ListValues<Rest, Values | Value> : Values | Text;

// A list value can be given as the number or boolean that prints as it: `12` for '12', none for '01'.
type ListInput<Value extends string> =
  | Value
  | (Value extends `${infer Number extends number}`
      ? `${Number}` extends Value
        ? Number
        : never
      : never)
  | (Value extends `${infer Boolean extends boolean}` ? Boolean : never);

// A scoped constraint replaces the built-in of the same name, so its param keeps the base type.
type ConstraintInput<
  Type extends string,
  Params extends string,
  Scoped extends string,
> = Type extends Scoped
  ? Scalar
  : Type extends NumericConstraint
    ? number | `${number}`
    : Type extends 'uuid' | 'hex'
      ? string
      : Type extends 'list'
        ? ListInput<ListValues<Params>>
        : Scalar;

type ConstraintOutput<
  Type extends string,
  Params extends string,
  Scoped extends string,
> = Type extends Scoped
  ? string
  : Type extends 'list'
    ? ListValues<Params>
    : Type extends NumericConstraint
      ? `${number}`
      : string;

type InputOf<
  Constraints extends readonly Constraint[],
  Scoped extends string,
  Value = Scalar,
> = Constraints extends readonly [
  infer First extends Constraint,
  ...infer Rest extends readonly Constraint[],
]
  ? InputOf<Rest, Scoped, Value & ConstraintInput<First['type'], First['params'], Scoped>>
  : Value;

type OutputOf<
  Constraints extends readonly Constraint[],
  Scoped extends string,
  Value = string,
> = Constraints extends readonly [
  infer First extends Constraint,
  ...infer Rest extends readonly Constraint[],
]
  ? OutputOf<Rest, Scoped, Value & ConstraintOutput<First['type'], First['params'], Scoped>>
  : Value;

type CompileValue<Param extends RouteParam, Scoped extends string> = Param['wildcard'] extends true
  ? InputOf<Param['constraints'], Scoped> | readonly Scalar[]
  : InputOf<Param['constraints'], Scoped>;

type MatchValue<
  Param extends RouteParam,
  Format,
  Scoped extends string,
> = Param['wildcard'] extends true
  ? Format extends 'array'
    ? string[]
    : OutputOf<Param['constraints'], Scoped>
  : OutputOf<Param['constraints'], Scoped>;

type Simplify<Shape> = { [Key in keyof Shape]: Shape[Key] } & {};

type CompileShape<
  Params extends readonly RouteParam[],
  Scoped extends string,
> = Params extends unknown
  ? Simplify<
      {
        [Param in Params[number] as Param['optional'] extends true
          ? never
          : Param['name']]: CompileValue<Param, Scoped>;
      } & {
        [Param in Params[number] as Param['optional'] extends true ? Param['name'] : never]?:
          | CompileValue<Param, Scoped>
          | null
          | undefined;
      }
    >
  : never;

type MatchShape<
  Params extends readonly RouteParam[],
  Format,
  Scoped extends string,
> = Params extends unknown
  ? Simplify<
      {
        [Param in Params[number] as Param['optional'] extends true
          ? never
          : Param['name']]: MatchValue<Param, Format, Scoped>;
      } & {
        [Param in Params[number] as Param['optional'] extends true
          ? Param['name']
          : never]?: MatchValue<Param, Format, Scoped>;
      }
    >
  : never;

type WildcardFormatOf<Options> = Options extends { wildcardFormat?: infer Format }
  ? Format extends WildcardFormat
    ? Format
    : 'string'
  : 'string';

type ScopedNames<Options> = Options extends { constraints?: infer Constraints }
  ? Extract<keyof NonNullable<Constraints>, string>
  : never;

interface ScopedConstraints<Scoped extends string> {
  constraints?: Readonly<Record<Scoped, ConstraintValidation>> | undefined;
}

type MatchParams<Route extends string, Format, Scoped extends string> = string extends Route
  ? MatchedParam
  : MatchShape<RouteParams<Route>, Format, Scoped>;

/** The params object a compiled route accepts, given the compile options. */
type InferCompileParams<Route extends string, Options = object> = string extends Route
  ? CompileParams
  : CompileShape<RouteParams<Route>, ScopedNames<Options>>;

/** The params object a successful match returns, given the match options. */
type InferMatchParams<Route extends string, Options = object> = MatchParams<
  Route,
  WildcardFormatOf<Options>,
  ScopedNames<Options>
>;

type ValidRoute<Route extends string> = [RouteParams<Route>] extends [never]
  ? `Invalid route pattern: ${Route}`
  : Route;

type BuildPath<Route extends string, Scoped extends string> = string extends Route
  ? (params?: CompileParams) => string
  : false extends RouteParams<Route>[number]['optional']
    ? (params: CompileShape<RouteParams<Route>, Scoped>) => string
    : (params?: CompileShape<RouteParams<Route>, Scoped>) => string;

export type {
  BuildPath,
  InferCompileParams,
  InferMatchParams,
  MatchParams,
  RouteParam,
  RouteParams,
  ScopedConstraints,
  ValidRoute,
};
