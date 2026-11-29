import type { ModifyOutcome } from '@/services/mail/types';

export const resolveModified = (outcome: ModifyOutcome, id: string): string => {
  if (outcome.failed.includes(id)) throw new Error('Could not update this email. Try again.');
  return outcome.moved.get(id) ?? id;
};
