import { getRegisteredConstraint } from '../constraints/registry';
import type { ConstraintMap, ConstraintValidation } from '../contracts';

type ConstraintResolver = (name: string) => ConstraintValidation | undefined;

const createConstraintResolver = (scoped?: ConstraintMap): ConstraintResolver => {
  if (!scoped) {
    return getRegisteredConstraint;
  }

  const local = new Map(Object.entries(scoped));

  return (name) => local.get(name) ?? getRegisteredConstraint(name);
};

export type { ConstraintResolver };
export { getRegisteredConstraint, createConstraintResolver };
