import { DAY_MS } from '@/lib/time';
import { parseMessage } from '@/services/gmail/parsers';
import { createDemoMailbox } from '@/features/demo/mailbox';
import { toResource } from '@/features/demo/model';
import { DEMO_ACCOUNT } from '@/features/demo/is-demo';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { Email } from '@/types/email';

export const EVAL_NOW = Date.parse('2026-11-25T09:00:00Z');
export const EVAL_USER = { emailAddress: DEMO_ACCOUNT, name: 'Jordan Avery' };
export const EVAL_SINCE = EVAL_NOW - DAY_MS;

const FORMAT_FULL = 'full';

const allEmails = (): Email[] =>
  [...createDemoMailbox(EVAL_NOW).messages.values()]
    .map((message) => parseMessage(toResource(message, FORMAT_FULL, [])))
    .sort((a, b) => b.date.getTime() - a.date.getTime());

const emails = allEmails();

export const inboxEmails = (): Email[] => emails.filter((email) => email.labels.includes(SYSTEM_LABEL.inbox));

export const sentEmails = (): Email[] => emails.filter((email) => email.labels.includes(SYSTEM_LABEL.sent));

export const threadOf = (subjectPart: string): Email[] => {
  const root = emails.find((email) => email.subject.includes(subjectPart));
  return emails.filter((email) => email.threadId === root?.threadId).sort((a, b) => a.date.getTime() - b.date.getTime());
};
