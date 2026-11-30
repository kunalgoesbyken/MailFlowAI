import type { SnoozeUntil } from '@/features/rules/schema';
import type { ListedEmail } from '../email-list/listed-email';

export const SNOOZE_UNTIL_LABEL: Record<SnoozeUntil, string> = {
  tomorrow: 'tomorrow',
  weekend: 'the weekend',
  'next-week': 'next week',
};

export const AGENT_COPY = {
  emptyReply: 'Done.',
  stepCap: 'I could not finish that in a few steps. Try a narrower request.',
  proposalsWaiting: 'I prepared the changes above. Nothing happens until you approve them.',
  unreadable: 'The on-device AI gave an answer I could not follow. Try again.',
} as const;

export const ACTIVITY_TEXT = {
  search: 'Searched your mail',
  read: 'Read an email',
  thread: 'Read a conversation',
  open: 'Opened an email',
  navigate: 'Switched view',
  draftReply: 'Opened a reply draft for you to review',
} as const;

export const shownEmailsNote = (emails: ListedEmail[]): string =>
  `The user was shown these emails as a list: ${emails.map(({ sender, subject }) => `${sender}: ${subject}`).join('; ')}`;

export const NOTE_TEXT = {
  pending: 'The user has not decided on your proposed change yet.',
  applying: 'The user approved your proposed change and it is being applied.',
  approved: 'The user approved your proposed change and it was applied.',
  cancelled: 'The user cancelled your proposed change.',
  failed: 'Your proposed change was approved but could not be applied.',
} as const;
