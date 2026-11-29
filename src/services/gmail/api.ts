import ky from 'ky';
import type { Email, GmailMessage } from '@/types/email';
import { isDemoMode } from '@/features/demo/is-demo';
import { base64UrlToBytes } from '@/lib/utils';
import { toBase64, toBase64Url } from './base64';
import { gmailClient } from './client';
import { GmailApiError, HTTP_STATUS, ensureOk } from './errors';
import { parseMessage } from './parsers';
import {
  MAX_SEND_ATTACHMENT_BYTES,
  buildMultipartMessage,
  buildUploadBody,
  isControl,
  totalAttachmentBytes,
  type MimeAttachment,
} from './mime';
import { GMAIL_UPLOAD_BASE } from './types';

const CRLF = '\r\n';
const BATCH_CONCURRENCY = 8;
const UPLOAD_TIMEOUT_MS = 180_000;
const DEFAULT_LIST_SIZE = 50;

export type SendEmailOptions = {
  to: string[];
  subject: string;
  body: string;
  cc?: string[];
  bcc?: string[];
  threadId?: string;
  inReplyTo?: string;
  references?: string;
  attachments?: MimeAttachment[];
};

export type MessageRef = { id: string; threadId: string };

export type MessagePage = {
  messages?: MessageRef[];
  nextPageToken?: string;
  resultSizeEstimate: number;
};

export type EmailPage = { emails: Email[]; nextPageToken: string | null };

export type ApiMethods = {
  getUserProfile(): Promise<{ emailAddress: string; messagesTotal: number }>;
  listMessages(labelIds?: string[], maxResults?: number, pageToken?: string): Promise<MessagePage>;
  listEmails(labelIds: string[], maxResults: number, pageToken?: string): Promise<EmailPage>;
  searchEmails(query: string, maxResults: number, pageToken?: string): Promise<EmailPage>;
  getMessage(id: string): Promise<GmailMessage>;
  getBatchMessages(ids: string[]): Promise<GmailMessage[]>;
  getThread(threadId: string): Promise<Email[]>;
  sendEmail(options: SendEmailOptions): Promise<MessageRef>;
  createDraft(options: SendEmailOptions): Promise<{ id: string }>;
  deleteDraft(id: string): Promise<void>;
  getAttachment(messageId: string, attachmentId: string): Promise<Uint8Array<ArrayBuffer>>;
  modifyMessage(id: string, addLabels?: string[], removeLabels?: string[]): Promise<void>;
  markAsRead(id: string): Promise<void>;
  markAsUnread(id: string): Promise<void>;
};

const mapWithConcurrency = async <T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>
): Promise<PromiseSettledResult<R>[]> => {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;

  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = { status: 'fulfilled', value: await task(items[index]) };
      } catch (reason) {
        results[index] = { status: 'rejected', reason };
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
};

const stripControlChars = (value: string): string =>
  Array.from(value)
    .filter((char) => !isControl(char.codePointAt(0) ?? 0))
    .join('');

const isMessageId = (token: string): boolean =>
  token.length > 2 &&
  token.startsWith('<') &&
  token.endsWith('>') &&
  !token.slice(1, -1).includes('<') &&
  !token.slice(1, -1).includes('>');

const parseMessageIds = (value?: string): string[] =>
  (value ?? '')
    .split(/\s+/)
    .filter((token) => isMessageId(token) && stripControlChars(token) === token);

const addressList = (addresses: string[]): string => addresses.map(stripControlChars).join(', ');

const envelopeHeaders = (options: SendEmailOptions): string[] => {
  const lines = [
    `To: ${addressList(options.to)}`,
    `Subject: =?utf-8?B?${toBase64(options.subject)}?=`,
    'MIME-Version: 1.0',
  ];

  if (options.cc?.length) lines.push(`Cc: ${addressList(options.cc)}`);
  if (options.bcc?.length) lines.push(`Bcc: ${addressList(options.bcc)}`);

  const [inReplyTo] = parseMessageIds(options.inReplyTo);
  if (inReplyTo) {
    lines.push(`References: ${[...parseMessageIds(options.references), inReplyTo].join(' ')}`);
    lines.push(`In-Reply-To: ${inReplyTo}`);
  }
  return lines;
};

const buildRawMessage = (options: SendEmailOptions): string => {
  const lines = [...envelopeHeaders(options), 'Content-Type: text/plain; charset=utf-8', '', options.body];
  return toBase64Url(lines.join(CRLF));
};

const messagePath = (id: string): string => `users/me/messages/${encodeURIComponent(id)}`;

export const createApiMethods = (token: string): ApiMethods => {
  const client = gmailClient(token, { throwHttpErrors: false });

  const readJson = async <T>(action: string, request: Promise<Response>): Promise<T> =>
    (await ensureOk(action, await request)).json() as Promise<T>;

  const listMessages = (labelIds = ['INBOX'], maxResults = DEFAULT_LIST_SIZE, pageToken?: string): Promise<MessagePage> => {
    const searchParams = new URLSearchParams({ maxResults: String(maxResults) });
    for (const labelId of labelIds) searchParams.append('labelIds', labelId);
    if (pageToken) searchParams.set('pageToken', pageToken);
    return readJson('list messages', client.get('users/me/messages', { searchParams }));
  };

  const getMessage = (id: string): Promise<GmailMessage> => readJson('read message', client.get(messagePath(id)));

  const getBatchMessages = async (ids: string[]): Promise<GmailMessage[]> => {
    const results = await mapWithConcurrency(ids, BATCH_CONCURRENCY, getMessage);
    return results
      .filter((result): result is PromiseFulfilledResult<GmailMessage> => result.status === 'fulfilled')
      .map((result) => result.value);
  };

  const toEmailPage = async (page: MessagePage): Promise<EmailPage> => {
    const ids = (page.messages ?? []).map((message) => message.id);
    const messages = ids.length ? await getBatchMessages(ids) : [];
    return { emails: messages.map(parseMessage), nextPageToken: page.nextPageToken ?? null };
  };

  const modifyMessage = async (id: string, addLabels: string[] = [], removeLabels: string[] = []): Promise<void> => {
    const res = await client.post(`${messagePath(id)}/modify`, {
      json: { addLabelIds: addLabels, removeLabelIds: removeLabels },
    });
    await ensureOk('modify message', res);
  };

  const uploadMessage = async (options: SendEmailOptions, attachments: MimeAttachment[]): Promise<Response> => {
    if (totalAttachmentBytes(attachments) > MAX_SEND_ATTACHMENT_BYTES) {
      throw new GmailApiError('Attachments are larger than Gmail allows');
    }
    const message = await buildMultipartMessage(envelopeHeaders(options), options.body, attachments);
    const upload = buildUploadBody(message, { threadId: options.threadId });
    return ky.post(`${GMAIL_UPLOAD_BASE}/users/me/messages/send`, {
      searchParams: { uploadType: 'multipart' },
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': upload.contentType },
      body: upload.body,
      timeout: UPLOAD_TIMEOUT_MS,
      throwHttpErrors: false,
    });
  };

  return {
    getUserProfile: () => readJson('read profile', client.get('users/me/profile')),

    listMessages,

    listEmails: async (labelIds, maxResults, pageToken) => toEmailPage(await listMessages(labelIds, maxResults, pageToken)),

    searchEmails: async (query, maxResults, pageToken) => {
      const searchParams = new URLSearchParams({ q: query, maxResults: String(maxResults) });
      if (pageToken) searchParams.set('pageToken', pageToken);
      return toEmailPage(await readJson('search messages', client.get('users/me/messages', { searchParams })));
    },

    getMessage,

    getBatchMessages,

    async getThread(threadId) {
      const data = await readJson<{ messages?: GmailMessage[] }>(
        'read thread',
        client.get(`users/me/threads/${encodeURIComponent(threadId)}`)
      );
      return (data.messages ?? []).map(parseMessage);
    },

    async sendEmail(options) {
      const attachments = options.attachments ?? [];
      const request =
        attachments.length && !isDemoMode()
          ? uploadMessage(options, attachments)
          : client.post('users/me/messages/send', {
              json: { raw: buildRawMessage(options), threadId: options.threadId },
            });
      return readJson('send email', request);
    },

    async createDraft(options) {
      const data = await readJson<{ id: string }>(
        'create draft',
        client.post('users/me/drafts', {
          json: { message: { raw: buildRawMessage(options), threadId: options.threadId } },
        })
      );
      return { id: data.id };
    },

    async deleteDraft(id) {
      const res = await client.delete(`users/me/drafts/${encodeURIComponent(id)}`);
      if (res.status !== HTTP_STATUS.notFound) await ensureOk('delete draft', res);
    },

    async getAttachment(messageId, attachmentId) {
      const { data } = await readJson<{ data?: string }>(
        'download attachment',
        client.get(`${messagePath(messageId)}/attachments/${encodeURIComponent(attachmentId)}`, {
          timeout: UPLOAD_TIMEOUT_MS,
        })
      );
      if (!data) throw new GmailApiError('Attachment is empty or unavailable');
      return base64UrlToBytes(data);
    },

    modifyMessage,

    markAsRead: (id) => modifyMessage(id, [], ['UNREAD']),

    markAsUnread: (id) => modifyMessage(id, ['UNREAD'], []),
  };
};
