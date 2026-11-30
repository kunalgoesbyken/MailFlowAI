import { z } from 'zod';
import type { Email, GmailMessage } from '@/types/email';
import { base64UrlToBytes, toBase64, toBase64Url } from '@/lib/base64';
import { UserFacingError } from '@/lib/errors';
import { isControl } from '@/lib/file-safety';
import { MINUTE_MS } from '@/lib/time';
import { gmailClient } from './client';
import { HTTP_STATUS, ensureOk, readJson } from './response';
import { parseMessage } from './parsers';
import { gmailMessageSchema, gmailThreadSchema } from './schemas';
import {
  MAX_SEND_ATTACHMENT_BYTES,
  buildMultipartMessage,
  buildUploadBody,
  totalAttachmentBytes,
  type MimeAttachment,
} from './mime';
import { GMAIL_UPLOAD_BASE } from './types';

const CRLF = '\r\n';
const BATCH_CONCURRENCY = 8;
const UPLOAD_TIMEOUT_MS = 3 * MINUTE_MS;
const DEFAULT_LIST_SIZE = 50;
const MAX_DRAFT_PAGE = 500;

type SendEmailOptions = {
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

const profileSchema = z.object({ emailAddress: z.string(), messagesTotal: z.number().default(0) });
const messageRefSchema = z.object({ id: z.string(), threadId: z.string() });
const messagePageSchema = z.object({
  messages: z.array(messageRefSchema).optional(),
  nextPageToken: z.string().optional(),
});
const draftSchema = z.object({ id: z.string() });
const draftPageSchema = z.object({
  drafts: z.array(z.object({ id: z.string(), message: messageRefSchema })).optional(),
  nextPageToken: z.string().optional(),
});
const attachmentSchema = z.object({ data: z.string().optional() });

export type MessageRef = z.infer<typeof messageRefSchema>;

type MessagePage = z.infer<typeof messagePageSchema>;

type DraftPage = z.infer<typeof draftPageSchema>;

type EmailPage = { emails: Email[]; nextPageToken: string | null };

export type ApiMethods = {
  getUserProfile(): Promise<z.infer<typeof profileSchema>>;
  listMessages(labelIds?: string[], maxResults?: number, pageToken?: string, signal?: AbortSignal, query?: string): Promise<MessagePage>;
  listEmails(labelIds: string[], maxResults: number, pageToken?: string, query?: string): Promise<EmailPage>;
  searchEmails(query: string, maxResults: number, pageToken?: string): Promise<EmailPage>;
  searchMessageRefs(query: string, maxResults: number, pageToken?: string): Promise<MessagePage>;
  getMessage(id: string): Promise<GmailMessage>;
  getBatchMessages(ids: string[]): Promise<GmailMessage[]>;
  getThread(threadId: string): Promise<Email[]>;
  sendEmail(options: SendEmailOptions): Promise<MessageRef>;
  createDraft(options: SendEmailOptions): Promise<{ id: string }>;
  deleteDraft(id: string): Promise<void>;
  listDrafts(pageToken?: string): Promise<DraftPage>;
  getAttachment(messageId: string, attachmentId: string): Promise<Uint8Array<ArrayBuffer>>;
  modifyMessage(id: string, addLabels?: string[], removeLabels?: string[]): Promise<void>;
  insertMessage(raw: string, labelIds: string[]): Promise<MessageRef>;
  trashMessage(id: string): Promise<void>;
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
  const uploadClient = gmailClient(token, { prefix: GMAIL_UPLOAD_BASE, throwHttpErrors: false, timeout: UPLOAD_TIMEOUT_MS });

  const listMessages = (
    labelIds = ['INBOX'],
    maxResults = DEFAULT_LIST_SIZE,
    pageToken?: string,
    signal?: AbortSignal,
    query?: string
  ): Promise<MessagePage> => {
    const searchParams = new URLSearchParams({ maxResults: String(maxResults) });
    for (const labelId of labelIds) searchParams.append('labelIds', labelId);
    if (pageToken) searchParams.set('pageToken', pageToken);
    if (query) searchParams.set('q', query);
    return readJson('list messages', client.get('users/me/messages', { searchParams, signal }), messagePageSchema);
  };

  const getMessage = (id: string): Promise<GmailMessage> =>
    readJson('read message', client.get(messagePath(id)), gmailMessageSchema);

  const getBatchMessages = async (ids: string[]): Promise<GmailMessage[]> => {
    const results = await mapWithConcurrency(ids, BATCH_CONCURRENCY, getMessage);
    return results
      .filter((result): result is PromiseFulfilledResult<GmailMessage> => result.status === 'fulfilled')
      .map((result) => result.value);
  };

  const searchMessageRefs = (query: string, maxResults: number, pageToken?: string): Promise<MessagePage> => {
    const searchParams = new URLSearchParams({ q: query, maxResults: String(maxResults) });
    if (pageToken) searchParams.set('pageToken', pageToken);
    return readJson('search messages', client.get('users/me/messages', { searchParams }), messagePageSchema);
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
      throw new UserFacingError('Attachments are larger than Gmail allows');
    }
    const message = await buildMultipartMessage(envelopeHeaders(options), options.body, attachments);
    const upload = buildUploadBody(message, { threadId: options.threadId });
    return uploadClient.post('users/me/messages/send', {
      searchParams: { uploadType: 'multipart' },
      headers: { 'Content-Type': upload.contentType },
      body: upload.body,
    });
  };

  return {
    getUserProfile: () => readJson('read profile', client.get('users/me/profile'), profileSchema),

    listMessages,

    listEmails: async (labelIds, maxResults, pageToken, query) =>
      toEmailPage(await listMessages(labelIds, maxResults, pageToken, undefined, query)),

    searchEmails: async (query, maxResults, pageToken) => toEmailPage(await searchMessageRefs(query, maxResults, pageToken)),

    searchMessageRefs,

    getMessage,

    getBatchMessages,

    async getThread(threadId) {
      const data = await readJson(
        'read thread',
        client.get(`users/me/threads/${encodeURIComponent(threadId)}`),
        gmailThreadSchema
      );
      return data.messages.map(parseMessage);
    },

    async sendEmail(options) {
      const attachments = options.attachments ?? [];
      const request = attachments.length
        ? uploadMessage(options, attachments)
        : client.post('users/me/messages/send', {
            json: { raw: buildRawMessage(options), threadId: options.threadId },
          });
      return readJson('send email', request, messageRefSchema);
    },

    async createDraft(options) {
      return readJson(
        'create draft',
        client.post('users/me/drafts', {
          json: { message: { raw: buildRawMessage(options), threadId: options.threadId } },
        }),
        draftSchema
      );
    },

    async deleteDraft(id) {
      const res = await client.delete(`users/me/drafts/${encodeURIComponent(id)}`);
      if (res.status !== HTTP_STATUS.notFound) await ensureOk('delete draft', res);
    },

    listDrafts(pageToken) {
      const searchParams = new URLSearchParams({ maxResults: String(MAX_DRAFT_PAGE) });
      if (pageToken) searchParams.set('pageToken', pageToken);
      return readJson('list drafts', client.get('users/me/drafts', { searchParams }), draftPageSchema);
    },

    async getAttachment(messageId, attachmentId) {
      const { data } = await readJson(
        'download attachment',
        client.get(`${messagePath(messageId)}/attachments/${encodeURIComponent(attachmentId)}`, {
          timeout: UPLOAD_TIMEOUT_MS,
        }),
        attachmentSchema
      );
      if (!data) throw new UserFacingError('Attachment is empty or unavailable');
      return base64UrlToBytes(data);
    },

    modifyMessage,

    insertMessage: (raw, labelIds) =>
      readJson('save message', client.post('users/me/messages', { json: { raw, labelIds } }), messageRefSchema),

    async trashMessage(id) {
      const res = await client.post(`${messagePath(id)}/trash`);
      if (res.status !== HTTP_STATUS.notFound) await ensureOk('trash message', res);
    },
  };
};
