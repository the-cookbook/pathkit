import { describe, expect, expectTypeOf, it } from 'vitest';

import * as contracts from './contracts';
import * as constraintExports from './constraints';
import * as index from './index';

import type {
  CompileOptions as SourceCompileOptions,
  EncodeOptions as SourceEncodeOptions,
  EncodeParam as SourceEncodeParam,
} from './compile';
import type {
  DecodeParam as SourceDecodeParam,
  MatchOptions as SourceMatchOptions,
  WildcardFormat as SourceWildcardFormat,
} from './match';
import { PathKitError as SourcePathKitError, type PathKitErrorCode as SourceCode } from './errors';

import type {
  CompileOptions,
  Constraint,
  ConstraintMap,
  ConstraintOptions,
  ConstraintValidation,
  DecodeParam,
  EncodeOptions,
  EncodeParam,
  LiteralSegment,
  MatchOptions,
  MatchedParam,
  ParameterSegment,
  PathKitErrorCode,
  RouteSegment,
  Token,
  TokenType,
  WildcardFormat,
} from './index';

describe('index', () => {
  it('should export PathKitError', () => {
    expect(index.PathKitError).toBe(SourcePathKitError);
    expectTypeOf<PathKitErrorCode>().toEqualTypeOf<SourceCode>();
  });

  it('should export encode and scoped constraint option types', () => {
    expectTypeOf<EncodeOptions>().toEqualTypeOf<SourceEncodeOptions>();
    expectTypeOf<EncodeParam>().toEqualTypeOf<SourceEncodeParam>();
    expectTypeOf<ConstraintMap>().toEqualTypeOf<contracts.ConstraintMap>();
    expectTypeOf<ConstraintOptions>().toEqualTypeOf<contracts.ConstraintOptions>();
  });

  it('should export the decode and wildcard format types', () => {
    expectTypeOf<DecodeParam>().toEqualTypeOf<SourceDecodeParam>();
    expectTypeOf<WildcardFormat>().toEqualTypeOf<SourceWildcardFormat>();
  });

  it('should keep CompileOptions and MatchOptions free of the new options', () => {
    expectTypeOf<keyof CompileOptions>().toEqualTypeOf<'delimiter' | 'prune'>();
    expectTypeOf<MatchOptions>().not.toHaveProperty('constraints');
  });

  it('should export compile', () => {
    expect(index.compile).toEqual(expect.any(Function));
  });

  it('should export match', () => {
    expect(index.match).toEqual(expect.any(Function));
  });

  it('should export tokenize', () => {
    expect(index.tokenize).toEqual(expect.any(Function));
  });

  it('should export validateRoute', () => {
    expect(index.validateRoute).toEqual(expect.any(Function));
  });

  it('should export constraints namespace', () => {
    expect(index.constraints).toBeDefined();
    expect(index.constraints).toEqual(expect.objectContaining(constraintExports));
  });

  it('should export named constraints', () => {
    for (const exportName of Object.keys(constraintExports)) {
      expect(index).toHaveProperty(exportName);
    }
  });

  it('should export CompileOptions type', () => {
    expectTypeOf<CompileOptions>().toEqualTypeOf<SourceCompileOptions>();
  });

  it('should export MatchOptions type', () => {
    expectTypeOf<MatchOptions>().toEqualTypeOf<SourceMatchOptions>();
  });

  it('should export Constraint type', () => {
    expectTypeOf<Constraint>().toEqualTypeOf<contracts.Constraint>();
  });

  it('should export ConstraintValidation type', () => {
    expectTypeOf<ConstraintValidation>().toEqualTypeOf<contracts.ConstraintValidation>();
  });

  it('should export LiteralSegment type', () => {
    expectTypeOf<LiteralSegment>().toEqualTypeOf<contracts.LiteralSegment>();
  });

  it('should export MatchedParam type', () => {
    expectTypeOf<MatchedParam>().toEqualTypeOf<contracts.MatchedParam>();
  });

  it('should export ParameterSegment type', () => {
    expectTypeOf<ParameterSegment>().toEqualTypeOf<contracts.ParameterSegment>();
  });

  it('should export RouteSegment type', () => {
    expectTypeOf<RouteSegment>().toEqualTypeOf<contracts.RouteSegment>();
  });

  it('should export Token type', () => {
    expectTypeOf<Token>().toEqualTypeOf<contracts.Token>();
  });

  it('should export TokenType type', () => {
    expectTypeOf<TokenType>().toEqualTypeOf<contracts.TokenType>();
  });
});
