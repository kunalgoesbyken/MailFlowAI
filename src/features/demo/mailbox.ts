import type { GmailHeader } from '@/types/email';
import { GMAIL_API_BASE, GMAIL_UPLOAD_BASE } from '@/services/gmail/types';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { DEMO_LABELS, DEMO_SEEDS, type DemoSeed } from './data';
import {
  batchModify,
  createDraft,
  createLabel,
  deleteDraft,
  deleteLabel,
  failure,
  getAttachment,
  getLabel,
  getThread,
  insertMessage,
  json,
  listDrafts,
  listMessages,
  modifyMessage,
  notFound,
  renameLabel,
  sendMessage,
  sendUpload,
  trashMessage,
} from './handlers';
import { DEMO_ACCOUNT } from './is-demo';
import { CATEGORY_LABEL } from './label-ids';
import { ME, headerOf, latestInThread, messageIdFor, toResource, toSnippet, type DemoMailbox, type StoredLabel, type StoredMessage } from './model';

const SYSTEM_LABELS: string[] = [
  SYSTEM_LABEL.inbox,
  SYSTEM_LABEL.sent,
  SYSTEM_LABEL.unread,
  SYSTEM_LABEL.starred,
  SYSTEM_LABEL.important,
  SYSTEM_LABEL.trash,
  SYSTEM_LABEL.spam,
  SYSTEM_LABEL.draft,
  ...Object.values(CATEGORY_LABEL),
];

const API_PATH = `${new URL(GMAIL_API_BASE).pathname}/users/me/`;
const UPLOAD_SEND_PATH = `${new URL(GMAIL_UPLOAD_BASE).pathname}/users/me/messages/send`;

const buildHeaders = (seed: DemoSeed, time: number, parent: StoredMessage | undefined): GmailHeader[] => {
  const headers: GmailHeader[] = [
    { name: 'From', value: seed.from },
    { name: 'To', value: seed.to ?? ME },
    { name: 'Subject', value: seed.subject },
    { name: 'Date', value: new Date(time).toUTCString() },
    { name: 'Message-ID', value: messageIdFor(seed.id) },
  ];
  if (seed.cc) headers.push({ name: 'Cc', value: seed.cc });
  if (parent) {
    const parentId = headerOf(parent.headers, 'Message-ID');
    headers.push({ name: 'In-Reply-To', value: parentId }, { name: 'References', value: parentId });
  }
  for (const [name, value] of Object.entries(seed.headers ?? {})) headers.push({ name, value });
  return headers;
};

export const createDemoMailbox = (now: number = Date.now()): DemoMailbox => {
  const mailbox: DemoMailbox = {
    messages: new Map(),
    labels: new Map<string, StoredLabel>([
      ...SYSTEM_LABELS.map((id): [string, StoredLabel] => [id, { id, name: id, type: 'system' }]),
      ...DEMO_LABELS.map(({ id, name }): [string, StoredLabel] => [id, { id, name, type: 'user' }]),
    ]),
    sequence: 0,
  };

  const oldestFirst = [...DEMO_SEEDS].sort((a, b) => b.ago - a.ago);
  for (const seed of oldestFirst) {
    const time = now - seed.ago;
    const threadId = seed.thread ?? seed.id;
    mailbox.messages.set(seed.id, {
      id: seed.id,
      threadId,
      labelIds: new Set(seed.labels),
      time,
      headers: buildHeaders(seed, time, latestInThread(mailbox, threadId)),
      body: seed.body,
      html: seed.html ?? false,
      snippet: toSnippet(seed.body),
      files: [],
    });
  }
  return mailbox;
};

const route = async (mailbox: DemoMailbox, request: Request): Promise<Response> => {
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  if (method === 'POST' && url.pathname === UPLOAD_SEND_PATH) {
    return sendUpload(mailbox, await request.text(), request.headers.get('Content-Type') ?? '');
  }
  if (!url.pathname.startsWith(API_PATH)) return failure(404, 'Not found');

  const segments = url.pathname.slice(API_PATH.length).split('/').map(decodeURIComponent);
  const params = url.searchParams;
  const readBody = (): Promise<unknown> => request.json().catch(() => null);
  const [resource, id, action] = segments;

  if (method === 'GET' && resource === 'profile' && segments.length === 1) {
    return json({ emailAddress: DEMO_ACCOUNT, messagesTotal: mailbox.messages.size, historyId: String(mailbox.sequence) });
  }

  if (resource === 'messages') {
    if (method === 'GET' && segments.length === 1) return listMessages(mailbox, params);
    if (method === 'POST' && segments.length === 1) return insertMessage(mailbox, await readBody());
    if (method === 'POST' && id === 'send' && segments.length === 2) return sendMessage(mailbox, await readBody());
    if (method === 'POST' && id === 'batchModify' && segments.length === 2) return batchModify(mailbox, await readBody());

    const message = id === undefined ? undefined : mailbox.messages.get(id);
    if (!message) return notFound();
    if (method === 'GET' && segments.length === 2) {
      return json(toResource(message, params.get('format') ?? 'full', params.getAll('metadataHeaders')));
    }
    if (method === 'POST' && action === 'modify' && segments.length === 3) {
      return modifyMessage(mailbox, message, await readBody());
    }
    if (method === 'POST' && action === 'trash' && segments.length === 3) return trashMessage(mailbox, message);
    if (method === 'GET' && action === 'attachments' && segments.length === 4) return getAttachment(message, segments[3]);
  }

  if (resource === 'drafts' && segments.length === 1) {
    if (method === 'GET') return listDrafts(mailbox);
    if (method === 'POST') return createDraft(mailbox, await readBody());
  }

  if (method === 'DELETE' && resource === 'drafts' && id !== undefined && segments.length === 2) {
    return deleteDraft(mailbox, id);
  }

  if (method === 'GET' && resource === 'threads' && id !== undefined && segments.length === 2) {
    return getThread(mailbox, id, params);
  }

  if (resource === 'labels' && segments.length === 1) {
    if (method === 'GET') return json({ labels: [...mailbox.labels.values()] });
    if (method === 'POST') return createLabel(mailbox, await readBody());
  }

  if (resource === 'labels' && id !== undefined && segments.length === 2) {
    const label = mailbox.labels.get(id);
    if (!label) return notFound();
    if (method === 'GET') return getLabel(mailbox, label);
    if (method === 'PATCH' || method === 'PUT') return renameLabel(mailbox, label, await readBody());
    if (method === 'DELETE') return deleteLabel(mailbox, label);
  }

  if (method === 'POST' && (resource === 'watch' || resource === 'stop') && segments.length === 1) return json({});

  return failure(404, 'Not found');
};

export const createDemoFetch =
  (mailbox: DemoMailbox) =>
  async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    request.signal.throwIfAborted();
    return route(mailbox, request);
  };
