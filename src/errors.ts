type PathKitErrorCode =
  | 'invalid-pattern'
  | 'duplicate-param'
  | 'unknown-constraint'
  | 'invalid-constraint'
  | 'constraint-violation'
  | 'missing-param'
  | 'invalid-param';

// `name` is intentionally inherited ('Error') so messages, stack headers and snapshots stay unchanged.
class PathKitError extends Error {
  readonly code: PathKitErrorCode;
  readonly param: string | undefined;

  constructor(message: string, code: PathKitErrorCode, param?: string) {
    super(message);
    this.code = code;
    this.param = param;
  }
}

export type { PathKitErrorCode };
export { PathKitError };
