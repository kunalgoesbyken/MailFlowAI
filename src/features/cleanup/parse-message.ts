import type { MessageMeta } from '@/services/mail/types';
import { parseAddress, parseAddressList } from '@/lib/address';
import { senderLabel } from '@/lib/sender';
import { senderKey } from './sender-key';
import { parseListUnsubscribe } from './unsubscribe';
import type { ScannedMessage } from './types';

const UNKNOWN_SENDER = 'unknown sender';
const NOT_AUTO_SUBMITTED = 'no';
const BULK_PRECEDENCE = new Set(['bulk', 'list', 'junk']);
const PARAMETER_SEPARATOR = ';';

const headerToken = (value = ''): string => value.split(PARAMETER_SEPARATOR)[0].trim().toLowerCase();

const hasValue = (value?: string): boolean => Boolean(value?.trim());

const isAutomated = ({ autoSubmitted, precedence, listId }: MessageMeta): boolean => {
  const autoSubmittedToken = headerToken(autoSubmitted);
  return (
    (autoSubmittedToken !== '' && autoSubmittedToken !== NOT_AUTO_SUBMITTED) ||
    BULK_PRECEDENCE.has(headerToken(precedence)) ||
    hasValue(listId)
  );
};

const isAddress = (value: string): boolean => value.includes('@');

export const parseScannedMessage = (meta: MessageMeta): ScannedMessage => {
  const from = parseAddress(meta.from);
  const email = from.email.toLowerCase();
  const known = isAddress(email);

  return {
    id: meta.id,
    threadId: meta.threadId,
    labelIds: meta.labels,
    senderEmail: known ? email : UNKNOWN_SENDER,
    senderKey: known ? senderKey(email) : UNKNOWN_SENDER,
    senderName: senderLabel({ name: from.name, email }),
    subject: meta.subject,
    snippet: meta.snippet,
    dateMs: meta.dateMs,
    hasReplyHeaders: hasValue(meta.inReplyTo) || hasValue(meta.references),
    isAutomated: isAutomated(meta),
    unsubscribe: parseListUnsubscribe(meta.listUnsubscribe, meta.listUnsubscribePost),
  };
};

export const parseRecipientKeys = ({ to, cc }: MessageMeta): string[] =>
  [to, cc]
    .flatMap((value) => parseAddressList(value))
    .map(({ email }) => email)
    .filter(isAddress)
    .map(senderKey);
