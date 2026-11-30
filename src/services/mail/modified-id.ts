import type { ModifyOutcome } from './types';

const DEFAULT_FAILURE = 'Could not update this email. Try again.';

export const resolveModified = (outcome: ModifyOutcome, id: string, failure = DEFAULT_FAILURE): string => {
  if (outcome.failed.includes(id)) throw new Error(failure);
  return outcome.moved.get(id) ?? id;
};
