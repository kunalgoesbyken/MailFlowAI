import type { Email } from '@/types/email';
import { plural } from '@/lib/plural';
import { senderLabel } from '@/lib/sender';
import type { SnoozeUntil } from '@/features/rules/schema';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { LabelRef } from '@/services/mail/types';
import { SNOOZE_UNTIL_LABEL } from './copy';
import type { ChangeTool } from './protocol';

export type ProposalExtra = { label?: LabelRef; until?: SnoozeUntil };

export type Proposal = {
  id: string;
  tool: ChangeTool;
  emails: Email[];
  extra: ProposalExtra;
  title: string;
  done: string;
};

type Wording = {
  applies: (email: Email, extra: ProposalExtra) => boolean;
  title: (subject: string, extra: ProposalExtra) => string;
  done: (subject: string, extra: ProposalExtra) => string;
};

const has = (email: Email, label: string): boolean => email.labels.includes(label);

const labelName = ({ label }: ProposalExtra): string => label?.name ?? '';

const labelId = ({ label }: ProposalExtra): string => label?.id ?? '';

const untilName = ({ until }: ProposalExtra): string => (until ? SNOOZE_UNTIL_LABEL[until] : '');

const WORDING: Record<ChangeTool, Wording> = {
  archive: {
    applies: (email) => has(email, SYSTEM_LABEL.inbox),
    title: (subject) => `Archive ${subject}`,
    done: (subject) => `Archived ${subject}`,
  },
  trash: {
    applies: (email) => !has(email, SYSTEM_LABEL.trash),
    title: (subject) => `Move ${subject} to trash`,
    done: (subject) => `Moved ${subject} to trash`,
  },
  markRead: {
    applies: (email) => email.isUnread,
    title: (subject) => `Mark ${subject} as read`,
    done: (subject) => `Marked ${subject} as read`,
  },
  markUnread: {
    applies: (email) => !email.isUnread,
    title: (subject) => `Mark ${subject} as unread`,
    done: (subject) => `Marked ${subject} as unread`,
  },
  star: {
    applies: (email) => !has(email, SYSTEM_LABEL.starred),
    title: (subject) => `Star ${subject}`,
    done: (subject) => `Starred ${subject}`,
  },
  unstar: {
    applies: (email) => has(email, SYSTEM_LABEL.starred),
    title: (subject) => `Remove the star from ${subject}`,
    done: (subject) => `Removed the star from ${subject}`,
  },
  moveToInbox: {
    applies: (email) => !has(email, SYSTEM_LABEL.inbox),
    title: (subject) => `Move ${subject} to inbox`,
    done: (subject) => `Moved ${subject} to inbox`,
  },
  addLabel: {
    applies: (email, extra) => !has(email, labelId(extra)),
    title: (subject, extra) => `Add the label ${labelName(extra)} to ${subject}`,
    done: (subject, extra) => `Added the label ${labelName(extra)} to ${subject}`,
  },
  removeLabel: {
    applies: (email, extra) => has(email, labelId(extra)),
    title: (subject, extra) => `Remove the label ${labelName(extra)} from ${subject}`,
    done: (subject, extra) => `Removed the label ${labelName(extra)} from ${subject}`,
  },
  snooze: {
    applies: (email) => has(email, SYSTEM_LABEL.inbox),
    title: (subject, extra) => `Snooze ${subject} until ${untilName(extra)}`,
    done: (subject, extra) => `Snoozed ${subject} until ${untilName(extra)}`,
  },
};

const SENDER_JOINER = ' from ';

const subjectOf = (emails: Email[]): string => {
  const senders = new Set(emails.map((email) => email.from.email.toLowerCase()));
  const sender = senders.size === 1 ? `${SENDER_JOINER}${senderLabel(emails[0].from)}` : '';
  return `${plural(emails.length, 'email')}${sender}`;
};

export const buildProposal = (tool: ChangeTool, candidates: Email[], extra: ProposalExtra): Proposal | null => {
  const wording = WORDING[tool];
  const emails = candidates.filter((email) => wording.applies(email, extra));
  if (emails.length === 0) return null;
  const subject = subjectOf(emails);
  return { id: crypto.randomUUID(), tool, emails, extra, title: wording.title(subject, extra), done: wording.done(subject, extra) };
};
