import type { Email } from '@/types/email';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';

export type MailKind = 'normal' | 'trash' | 'spam' | 'draft';

export const isStarred = (email: Email): boolean => email.labels.includes(SYSTEM_LABEL.starred);

export const kindOf = ({ labels }: Email): MailKind => {
  if (labels.includes(SYSTEM_LABEL.trash)) return 'trash';
  if (labels.includes(SYSTEM_LABEL.spam)) return 'spam';
  return labels.includes(SYSTEM_LABEL.draft) ? 'draft' : 'normal';
};
