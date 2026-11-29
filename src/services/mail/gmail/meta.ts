import type { GmailMessage } from '@/types/email';
import { headerValue, messageTimeMs } from '@/services/gmail/headers';
import type { MessageMeta } from '../types';

export const META_HEADERS = [
  'From',
  'To',
  'Cc',
  'Subject',
  'Date',
  'List-Unsubscribe',
  'List-Unsubscribe-Post',
  'List-Id',
  'In-Reply-To',
  'References',
  'Auto-Submitted',
  'Precedence',
] as const;

export const toMessageMeta = (message: GmailMessage): MessageMeta => {
  const header = (name: (typeof META_HEADERS)[number]): string | undefined => headerValue(message, name);

  return {
    id: message.id,
    threadId: message.threadId,
    labels: message.labelIds ?? [],
    from: header('From') ?? '',
    to: header('To') ?? '',
    cc: header('Cc') ?? '',
    subject: header('Subject') ?? '',
    snippet: message.snippet ?? '',
    dateMs: messageTimeMs(message),
    listUnsubscribe: header('List-Unsubscribe'),
    listUnsubscribePost: header('List-Unsubscribe-Post'),
    listId: header('List-Id'),
    inReplyTo: header('In-Reply-To'),
    references: header('References'),
    autoSubmitted: header('Auto-Submitted'),
    precedence: header('Precedence'),
  };
};
