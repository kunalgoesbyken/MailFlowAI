import type { GmailHeader, GmailMessage } from '@/types/email';
import { GMAIL_API_BASE } from '@/services/gmail/types';
import { toBase64Url } from '@/services/gmail/base64';
import { base64UrlDecode } from '@/lib/utils';
import { DEMO_SEEDS, DEMO_USER_NAME, type DemoSeed } from './data';
import { DEMO_ACCOUNT } from './is-demo';
import { HIDDEN_LABELS, compileQuery, type SearchableMessage } from './search';

type StoredMessage = {
  id: string;
  threadId: string;
  labelIds: Set<string>;
  time: number;
  headers: GmailHeader[];
  body: string;
  html: boolean;
  snippet: string;
};

type StoredLabel = { id: string; name: string; type: 'system' | 'user' };

export type DemoMailbox = {
  messages: Map<string, StoredMessage>;
  labels: Map<string, StoredLabel>;
  sequence: number;
};

const SYSTEM_LABELS = [
  'INBOX',
  'SENT',
  'UNREAD',
  'STARRED',
  'IMPORTANT',
  'TRASH',
  'SPAM',
  'DRAFT',
  'CATEGORY_PERSONAL',
  'CATEGORY_SOCIAL',
  'CATEGORY_PROMOTIONS',
  'CATEGORY_UPDATES',
  'CATEGORY_FORUMS',
];

const ME = `${DEMO_USER_NAME} <${DEMO_ACCOUNT}>`;
const MESSAGE_ID_DOMAIN = 'mailflow.demo';
const SNIPPET_CHARS = 140;
const DEFAULT_PAGE_SIZE = 100;
const MAX_PAGE_SIZE = 500;
const HEADER_SEPARATOR = '\r\n\r\n';
const LINE_SEPARATOR = '\r\n';
const ENCODED_WORD_PREFIX = '=?utf-8?b?';
const ENCODED_WORD_SUFFIX = '?=';
const API_PATH = `${new URL(GMAIL_API_BASE).pathname}/users/me/`;

const messageIdFor = (id: string): string => `<${id}@${MESSAGE_ID_DOMAIN}>`;

const toSnippet = (body: string): string => body.split(/\s+/).join(' ').trim().slice(0, SNIPPET_CHARS);

const headerOf = (headers: GmailHeader[], name: string): string =>
  headers.find((header) => header.name.toLowerCase() === name.toLowerCase())?.value ?? '';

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

const latestInThread = (mailbox: DemoMailbox, threadId: string): StoredMessage | undefined => {
  let latest: StoredMessage | undefined;
  for (const message of mailbox.messages.values()) {
    if (message.threadId === threadId && (!latest || message.time > latest.time)) latest = message;
  }
  return latest;
};

export const createDemoMailbox = (now: number = Date.now()): DemoMailbox => {
  const mailbox: DemoMailbox = {
    messages: new Map(),
    labels: new Map(SYSTEM_LABELS.map((id) => [id, { id, name: id, type: 'system' }])),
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
    });
  }
  return mailbox;
};

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

const failure = (status: number, message: string): Response => json({ error: { code: status, message } }, status);

const noContent = (): Response => new Response(null, { status: 204 });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

const toResource = (message: StoredMessage, format: string, metadataHeaders: string[]): GmailMessage => {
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

const toSearchable = (message: StoredMessage): SearchableMessage => ({
  labelIds: message.labelIds,
  from: headerOf(message.headers, 'From'),
  to: [headerOf(message.headers, 'To'), headerOf(message.headers, 'Cc')].join(', '),
  subject: headerOf(message.headers, 'Subject'),
  text: message.body,
  messageId: headerOf(message.headers, 'Message-ID'),
  time: message.time,
});

const findLabelByName = (mailbox: DemoMailbox, name: string): StoredLabel | undefined => {
  const wanted = name.toLowerCase();
  for (const label of mailbox.labels.values()) {
    if (label.name.toLowerCase() === wanted) return label;
  }
  return undefined;
};

const parsePageToken = (token: string | null): number | null => {
  if (token === null) return 0;
  const offset = Number(token);
  return Number.isInteger(offset) && offset >= 0 && String(offset) === token ? offset : null;
};

const parsePageSize = (value: string | null): number => {
  const size = Number(value);
  return Number.isInteger(size) && size > 0 ? Math.min(size, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
};

const newestFirst = (mailbox: DemoMailbox): StoredMessage[] =>
  [...mailbox.messages.values()].sort((a, b) => b.time - a.time);

const listMessages = (mailbox: DemoMailbox, params: URLSearchParams): Response => {
  const offset = parsePageToken(params.get('pageToken'));
  if (offset === null) return failure(400, 'Invalid pageToken');

  const size = parsePageSize(params.get('maxResults'));
  const labelIds = params.getAll('labelIds').flatMap((value) => value.split(',')).filter(Boolean);
  const query = compileQuery(params.get('q') ?? '', (name) => findLabelByName(mailbox, name)?.id ?? null, Date.now());
  const showHidden =
    params.get('includeSpamTrash') === 'true' || query.includesHidden || labelIds.some((id) => HIDDEN_LABELS.has(id));

  const matches = newestFirst(mailbox).filter(
    (message) =>
      labelIds.every((id) => message.labelIds.has(id)) &&
      (showHidden || ![...HIDDEN_LABELS].some((id) => message.labelIds.has(id))) &&
      query.test(toSearchable(message))
  );

  const page = matches.slice(offset, offset + size);
  const next = offset + size;
  return json({
    ...(page.length ? { messages: page.map(({ id, threadId }) => ({ id, threadId })) } : {}),
    ...(next < matches.length ? { nextPageToken: String(next) } : {}),
    resultSizeEstimate: matches.length,
  });
};

const applyLabels = (mailbox: DemoMailbox, message: StoredMessage, add: string[], remove: string[]): boolean => {
  if (![...add, ...remove].every((id) => mailbox.labels.has(id))) return false;
  for (const id of remove) message.labelIds.delete(id);
  for (const id of add) message.labelIds.add(id);
  return true;
};

const decodeEncodedWord = (value: string): string =>
  value.toLowerCase().startsWith(ENCODED_WORD_PREFIX) && value.endsWith(ENCODED_WORD_SUFFIX)
    ? base64UrlDecode(value.slice(ENCODED_WORD_PREFIX.length, -ENCODED_WORD_SUFFIX.length))
    : value;

const parseRaw = (raw: string): { headers: GmailHeader[]; body: string } => {
  const split = raw.indexOf(HEADER_SEPARATOR);
  const head = split === -1 ? raw : raw.slice(0, split);
  const body = split === -1 ? '' : raw.slice(split + HEADER_SEPARATOR.length);
  const headers: GmailHeader[] = [];
  for (const line of head.split(LINE_SEPARATOR)) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    headers.push({ name: line.slice(0, colon).trim(), value: decodeEncodedWord(line.slice(colon + 1).trim()) });
  }
  return { headers, body };
};

const sendMessage = (mailbox: DemoMailbox, payload: unknown): Response => {
  if (!isRecord(payload) || typeof payload.raw !== 'string') return failure(400, 'Missing raw message');

  const { headers, body } = parseRaw(base64UrlDecode(payload.raw));
  mailbox.sequence += 1;
  const id = `demo-new-${mailbox.sequence}`;
  const requestedThread = typeof payload.threadId === 'string' ? payload.threadId : '';
  const threadId = latestInThread(mailbox, requestedThread) ? requestedThread : id;
  const time = Date.now();
  const stored: GmailHeader[] = [
    { name: 'From', value: ME },
    ...headers.filter(({ name }) => !['from', 'date', 'message-id'].includes(name.toLowerCase())),
    { name: 'Date', value: new Date(time).toUTCString() },
    { name: 'Message-ID', value: messageIdFor(id) },
  ];

  mailbox.messages.set(id, {
    id,
    threadId,
    labelIds: new Set(['SENT']),
    time,
    headers: stored,
    body,
    html: false,
    snippet: toSnippet(body),
  });
  return json({ id, threadId, labelIds: ['SENT'] });
};

const createLabel = (mailbox: DemoMailbox, payload: unknown): Response => {
  const name = isRecord(payload) && typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!name) return failure(400, 'Invalid label name');
  if (findLabelByName(mailbox, name)) return failure(409, 'Label name exists or conflicts');

  mailbox.sequence += 1;
  const label: StoredLabel = { id: `Label_${mailbox.sequence}`, name, type: 'user' };
  mailbox.labels.set(label.id, label);
  return json(label);
};

const getThread = (mailbox: DemoMailbox, threadId: string, params: URLSearchParams): Response => {
  const messages = [...mailbox.messages.values()]
    .filter((message) => message.threadId === threadId)
    .sort((a, b) => a.time - b.time);
  if (!messages.length) return failure(404, 'Requested entity was not found.');
  const format = params.get('format') ?? 'full';
  const headers = params.getAll('metadataHeaders');
  return json({ id: threadId, messages: messages.map((message) => toResource(message, format, headers)) });
};

const route = async (mailbox: DemoMailbox, request: Request): Promise<Response> => {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(API_PATH)) return failure(404, 'Not found');

  const segments = url.pathname.slice(API_PATH.length).split('/').map(decodeURIComponent);
  const params = url.searchParams;
  const method = request.method.toUpperCase();
  const readBody = (): Promise<unknown> => request.json().catch(() => null);
  const [resource, id, action] = segments;

  if (method === 'GET' && resource === 'profile' && segments.length === 1) {
    return json({ emailAddress: DEMO_ACCOUNT, messagesTotal: mailbox.messages.size, historyId: String(mailbox.sequence) });
  }

  if (resource === 'messages') {
    if (method === 'GET' && segments.length === 1) return listMessages(mailbox, params);
    if (method === 'POST' && id === 'send' && segments.length === 2) return sendMessage(mailbox, await readBody());
    if (method === 'POST' && id === 'batchModify' && segments.length === 2) {
      const payload = await readBody();
      if (!isRecord(payload)) return failure(400, 'Invalid request');
      const add = stringList(payload.addLabelIds);
      const remove = stringList(payload.removeLabelIds);
      for (const messageId of stringList(payload.ids)) {
        const message = mailbox.messages.get(messageId);
        if (message && !applyLabels(mailbox, message, add, remove)) return failure(400, 'Invalid label');
      }
      return noContent();
    }

    const message = id === undefined ? undefined : mailbox.messages.get(id);
    if (!message) return failure(404, 'Requested entity was not found.');
    if (method === 'GET' && segments.length === 2) {
      return json(toResource(message, params.get('format') ?? 'full', params.getAll('metadataHeaders')));
    }
    if (method === 'POST' && action === 'modify' && segments.length === 3) {
      const payload = await readBody();
      const add = isRecord(payload) ? stringList(payload.addLabelIds) : [];
      const remove = isRecord(payload) ? stringList(payload.removeLabelIds) : [];
      if (!applyLabels(mailbox, message, add, remove)) return failure(400, 'Invalid label');
      return json(toResource(message, 'minimal', []));
    }
  }

  if (method === 'GET' && resource === 'threads' && id !== undefined && segments.length === 2) {
    return getThread(mailbox, id, params);
  }

  if (resource === 'labels' && segments.length === 1) {
    if (method === 'GET') return json({ labels: [...mailbox.labels.values()] });
    if (method === 'POST') return createLabel(mailbox, await readBody());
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
