import { is } from './is';
import type { ConstraintTest } from '../contracts';

const patternTest = (source: string): ConstraintTest => {
  const pattern = new RegExp(source);

  return (value) => !is.nullish(value) && pattern.test(String(value));
};

export default patternTest;
