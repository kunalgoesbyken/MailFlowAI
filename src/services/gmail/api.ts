import type { GmailMessage } from '@/types/email';
import ky from 'ky';
import { isDemoMode } from '@/features/demo/is-demo';
import { base64UrlToBytes } from '@/lib/utils';
import { toBase64, toBase64Url } from './base64';
import { gmailClient } from './client';
import { parseMessage } from './parsers';
import {
  MAX_SEND_ATTACHMENT_BYTES,
  buildMultipartMessage,
  buildUploadBody,
  totalAttachmentBytes,
  type MimeAttachment,
} from './mime';
import { EmailError, GMAIL_UPLOAD_BASE } from './types';

const CRLF = '\r\n';
const BATCH_CONCURRENCY = 8;
const UPLOAD_TIMEOUT_MS = 180_000;
const NOT_FOUND_STATUS = 404;

export interface SendEmailOptions {
  to: string[];
  subject: string;
  body: string;
  cc?: string[];
  bcc?: string[];
  threadId?: string;
  inReplyTo?: string;
  references?: string;
  attachments?: MimeAttachment[];
}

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
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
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

const addressList = (addresses: string[]): string =>
  addresses.map(stripControlChars).join(', ');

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

export interface ApiMethods {
  getUserProfile(): Promise<{ emailAddress: string; messagesTotal: number }>;
  listMessages(
    labelIds?: string[],
    maxResults?: number,
    pageToken?: string
  ): Promise<{
    messages: { id: string; threadId: string }[];
    nextPageToken?: string;
    resultSizeEstimate: number;
  }>;
  getMessage(id: string): Promise<GmailMessage>;
  getBatchMessages(ids: string[]): Promise<GmailMessage[]>;
  searchMessages(
    query: string,
    maxResults?: number,
    pageToken?: string
  ): Promise<{
    messages: { id: string; threadId: string }[];
    nextPageToken?: string;
    resultSizeEstimate: number;
  }>;
  sendEmail(options: SendEmailOptions): Promise<{ id: string; threadId: string }>;
  createDraft(options: SendEmailOptions): Promise<{ id: string }>;
  deleteDraft(id: string): Promise<void>;
  getAttachment(messageId: string, attachmentId: string): Promise<Uint8Array<ArrayBuffer>>;
  modifyMessage(
    id: string,
    addLabels?: string[],
    removeLabels?: string[]
  ): Promise<void>;
  markAsRead(id: string): Promise<void>;
  markAsUnread(id: string): Promise<void>;
  watch(topicName: string): Promise<void>;
  stop(): Promise<void>;
  getThread(threadId: string): Promise<import('@/types/email').Email[]>;
}

export function createApiMethods(getToken: () => string | null): ApiMethods {
  const ensureAuthenticated = () => {
    const token = getToken();
    if (!token) {
      throw new EmailError('No access token');
    }
    return token;
  };

  function api(token: string) {
    return gmailClient(token, { throwHttpErrors: false });
  }

  const json = async <T>(res: Response): Promise<T> => {
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || res.statusText);
    }
    return res.json();
  };

  return {
    async getUserProfile() {
      const token = ensureAuthenticated();
      const res = await api(token).get('users/me/profile');
      return json(res);
    },

    async listMessages(labelIds = ['INBOX'], maxResults = 50, pageToken?: string) {
      const token = ensureAuthenticated();
      const searchParams: Record<string, string> = { maxResults: String(maxResults) };
      if (labelIds.length) searchParams.labelIds = labelIds.join(',');
      if (pageToken) searchParams.pageToken = pageToken;

      const res = await api(token).get('users/me/messages', { searchParams });
      return json(res);
    },

    async getMessage(id: string) {
      const token = ensureAuthenticated();
      const res = await api(token).get(`users/me/messages/${id}`);
      return json<GmailMessage>(res);
    },

    async getBatchMessages(ids: string[]) {
      const results = await mapWithConcurrency(ids, BATCH_CONCURRENCY, (id) => this.getMessage(id));
      return results
        .filter((r): r is PromiseFulfilledResult<GmailMessage> => r.status === 'fulfilled')
        .map((r) => r.value);
    },

    async searchMessages(query: string, maxResults = 50, pageToken?: string) {
      const token = ensureAuthenticated();
      const searchParams: Record<string, string> = { q: query, maxResults: String(maxResults) };
      if (pageToken) searchParams.pageToken = pageToken;
      const res = await api(token).get('users/me/messages', { searchParams });
      return json(res);
    },

    async sendEmail(options) {
      const token = ensureAuthenticated();
      const headers = envelopeHeaders(options);
      const attachments = options.attachments ?? [];
      let res: Response;

      if (attachments.length && !isDemoMode()) {
        if (totalAttachmentBytes(attachments) > MAX_SEND_ATTACHMENT_BYTES) {
          throw new EmailError('Attachments are larger than Gmail allows');
        }
        const message = await buildMultipartMessage(headers, options.body, attachments);
        const upload = buildUploadBody(message, { threadId: options.threadId });
        res = await ky.post(`${GMAIL_UPLOAD_BASE}/users/me/messages/send`, {
          searchParams: { uploadType: 'multipart' },
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': upload.contentType },
          body: upload.body,
          timeout: UPLOAD_TIMEOUT_MS,
          throwHttpErrors: false,
        });
      } else {
        res = await api(token).post('users/me/messages/send', {
          json: { raw: buildRawMessage(options), threadId: options.threadId },
        });
      }

      if (!res.ok) {
        const error = await res.text();
        throw new EmailError(`Failed to send email: ${error}`);
      }
      return res.json();
    },

    async createDraft(options) {
      const token = ensureAuthenticated();
      const res = await api(token).post('users/me/drafts', {
        json: { message: { raw: buildRawMessage(options), threadId: options.threadId } },
      });

      if (!res.ok) {
        const error = await res.text();
        throw new EmailError(`Failed to create draft: ${error}`);
      }
      const data = (await res.json()) as { id: string };
      return { id: data.id };
    },

    async deleteDraft(id) {
      const token = ensureAuthenticated();
      const res = await api(token).delete(`users/me/drafts/${encodeURIComponent(id)}`);
      if (!res.ok && res.status !== NOT_FOUND_STATUS) {
        throw new EmailError(`Failed to delete draft: ${res.statusText}`);
      }
    },

    async getAttachment(messageId, attachmentId) {
      const token = ensureAuthenticated();
      const res = await api(token).get(
        `users/me/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
        { timeout: UPLOAD_TIMEOUT_MS }
      );
      const { data } = await json<{ data?: string }>(res);
      if (!data) throw new EmailError('Attachment is empty or unavailable');
      return base64UrlToBytes(data);
    },

    async modifyMessage(id, addLabels, removeLabels) {
      const token = ensureAuthenticated();
      const res = await api(token).post(`users/me/messages/${id}/modify`, {
        json: { addLabelIds: addLabels || [], removeLabelIds: removeLabels || [] },
      });
      if (!res.ok) throw new Error(`Failed to modify message: ${res.statusText}`);
    },

    async markAsRead(id: string) {
      return this.modifyMessage(id, [], ['UNREAD']);
    },

    async markAsUnread(id: string) {
      return this.modifyMessage(id, ['UNREAD'], []);
    },

    async watch(topicName: string) {
      const token = ensureAuthenticated();
      const res = await api(token).post('users/me/watch', {
        json: { topicName, labelIds: ['INBOX'] },
      });
      if (!res.ok) {
        const error = await res.text();
        throw new Error(`Failed to set up watch: ${error}`);
      }
    },

    async stop() {
      const token = ensureAuthenticated();
      const res = await api(token).post('users/me/stop');
      if (!res.ok) throw new Error(`Failed to stop watch: ${res.statusText}`);
    },

    async getThread(threadId: string) {
      const token = ensureAuthenticated();
      const res = await api(token).get(`users/me/threads/${threadId}`);
      if (!res.ok) throw new Error(`Failed to get thread: ${res.statusText}`);
      const data = await res.json() as { messages?: GmailMessage[] };
      if (!data.messages) return [];
      return data.messages.map((msg) => parseMessage(msg));
    },
  };
}
