import type { Email } from '@/types/email';
import { isStarred } from '@/features/mail/email-state';

export type SelectionRule = {
  label: string;
  matches: (email: Email) => boolean;
};

export const SELECTION_RULES: SelectionRule[] = [
  { label: 'All', matches: () => true },
  { label: 'None', matches: () => false },
  { label: 'Read', matches: (email) => !email.isUnread },
  { label: 'Unread', matches: (email) => email.isUnread },
  { label: 'Starred', matches: isStarred },
  { label: 'Unstarred', matches: (email) => !isStarred(email) },
];
