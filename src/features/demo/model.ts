import type { GmailHeader, GmailMessage } from '@/types/email';
import { toBase64Url } from '@/services/gmail/base64';
import { DEMO_USER_NAME } from './data';
import { DEMO_ACCOUNT } from './is-demo';
import type { SearchableMessage } from './search';

export type StoredMessage = {
  id: string;
  threadId: string;
  labelIds: Set<string>;
  time: number;
  headers: GmailHeader[];
  body: string;
  html: boolean;
  snippet: string;
};

export type StoredLabel = { id: string; name: string; type: 'system' | 'user' };

export type DemoMailbox = {
  messages: Map<string, StoredMessage>;
  labels: Map<string, StoredLabel>;
  sequence: number;
};

export const ME = `${DEMO_USER_NAME} <${DEMO_ACCOUNT}>`;
const MESSAGE_ID_DOMAIN = 'mailflow.demo';
const SNIPPET_CHARS = 140;

export const messageIdFor = (id: string): string => `<${id}@${MESSAGE_ID_DOMAIN}>`;

export const toSnippet = (body: string): string => body.split(/\s+/).join(' ').trim().slice(0, SNIPPET_CHARS);

export const headerOf = (headers: GmailHeader[], name: string): string =>
  headers.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value ?? '';

export const latestInThread = (mailbox: DemoMailbox, threadId: string): StoredMessage | undefined => {
  let latest: StoredMessage | undefined;
  for (const message of mailbox.messages.values()) {
    if (message.threadId === threadId && (!latest || message.time > latest.time)) latest = message;
  }
  return latest;
};

export const findLabelByName = (mailbox: DemoMailbox, name: string): StoredLabel | undefined => {
  const wanted = name.toLowerCase();
  for (const label of mailbox.labels.values()) {
    if (label.name.toLowerCase() === wanted) return label;
  }
  return undefined;
};

export const toResource = (message: StoredMessage, format: string, metadataHeaders: string[]): GmailMessage => {
  const resource: GmailMessage = {
    id: message.id,
    threadId: message.threadId,
    labelIds: [...message.labelIds],
    snippet: message.snippet,
    internalDate: String(message.time),
  };
  if (format === 'minimal') return resource;

  const mimeType = message.html ? 'text/html' : 'text/plain';
  if (format === 'metadata') {
    const wanted = new Set(metadataHeaders.map((name) => name.toLowerCase()));
    const headers = wanted.size ? message.headers.filter((header) => wanted.has(header.name.toLowerCase())) : message.headers;
    return { ...resource, payload: { mimeType, headers } };
  }
  return {
    ...resource,
    payload: { mimeType, headers: message.headers, body: { data: toBase64Url(message.body), size: message.body.length } },
  };
};

export const toSearchable = (message: StoredMessage): SearchableMessage => ({
  labelIds: message.labelIds,
  from: headerOf(message.headers, 'From'),
  to: [headerOf(message.headers, 'To'), headerOf(message.headers, 'Cc')].join(', '),
  subject: headerOf(message.headers, 'Subject'),
  text: message.body,
  messageId: headerOf(message.headers, 'Message-ID'),
  time: message.time,
});
