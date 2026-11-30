import type { KyInstance } from 'ky';
import type { GmailMessage } from '@/types/email';
import { headerValue, messageTimeMs } from '@/services/gmail/headers';
import { gmailMessageSchema } from '@/services/gmail/schemas';
import type { MessageMeta } from '../types';

const META_HEADERS = [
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

const toMessageMeta = (message: GmailMessage): MessageMeta => {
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

export const fetchMessageMeta = async (client: KyInstance, id: string, signal?: AbortSignal): Promise<MessageMeta> => {
  const searchParams = new URLSearchParams({ format: 'metadata' });
  for (const header of META_HEADERS) searchParams.append('metadataHeaders', header);
  const message = await client.get(`users/me/messages/${encodeURIComponent(id)}`, { searchParams, signal }).json(gmailMessageSchema);
  return toMessageMeta(message);
};
