type PathKitErrorCode =
  | 'invalid-pattern'
  | 'duplicate-param'
  | 'unknown-constraint'
  | 'invalid-constraint'
  | 'constraint-violation'
  | 'missing-param'
  | 'invalid-param';

class PathKitError extends Error {
  // On the prototype and not enumerable, like `Error.prototype.name`. It names the error where
  // `instanceof` cannot, as when an app loads both the ESM and the CommonJS build.
  static {
    Object.defineProperty(this.prototype, 'name', {
      value: 'PathKitError',
      writable: true,
      configurable: true,
    });
  }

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
