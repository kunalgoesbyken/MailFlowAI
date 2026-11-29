import type { GmailHeader } from '@/types/email';
import { base64UrlDecode } from '@/lib/utils';
import {
  ME,
  findLabelByName,
  latestInThread,
  messageIdFor,
  toResource,
  toSearchable,
  toSnippet,
  type DemoMailbox,
  type StoredLabel,
  type StoredMessage,
} from './model';
import { HIDDEN_LABELS, compileQuery } from './search';

const DEFAULT_PAGE_SIZE = 100;
const MAX_PAGE_SIZE = 500;
const HEADER_SEPARATOR = '\r\n\r\n';
const LINE_SEPARATOR = '\r\n';
const ENCODED_WORD_PREFIX = '=?utf-8?b?';
const ENCODED_WORD_SUFFIX = '?=';
const UNREAD_LABEL = 'UNREAD';

export const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const failure = (status: number, message: string): Response => json({ error: { code: status, message } }, status);

export const notFound = (): Response => failure(404, 'Requested entity was not found.');

const noContent = (): Response => new Response(null, { status: 204 });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const stringList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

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

export const listMessages = (mailbox: DemoMailbox, params: URLSearchParams): Response => {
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

export const modifyMessage = (mailbox: DemoMailbox, message: StoredMessage, payload: unknown): Response => {
  const add = isRecord(payload) ? stringList(payload.addLabelIds) : [];
  const remove = isRecord(payload) ? stringList(payload.removeLabelIds) : [];
  if (!applyLabels(mailbox, message, add, remove)) return failure(400, 'Invalid label');
  return json(toResource(message, 'minimal', []));
};

export const batchModify = (mailbox: DemoMailbox, payload: unknown): Response => {
  if (!isRecord(payload)) return failure(400, 'Invalid request');
  const add = stringList(payload.addLabelIds);
  const remove = stringList(payload.removeLabelIds);
  for (const messageId of stringList(payload.ids)) {
    const message = mailbox.messages.get(messageId);
    if (message && !applyLabels(mailbox, message, add, remove)) return failure(400, 'Invalid label');
  }
  return noContent();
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

export const sendMessage = (mailbox: DemoMailbox, payload: unknown): Response => {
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

export const createLabel = (mailbox: DemoMailbox, payload: unknown): Response => {
  const name = isRecord(payload) && typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!name) return failure(400, 'Invalid label name');
  if (findLabelByName(mailbox, name)) return failure(409, 'Label name exists or conflicts');

  mailbox.sequence += 1;
  const label: StoredLabel = { id: `Label_${mailbox.sequence}`, name, type: 'user' };
  mailbox.labels.set(label.id, label);
  return json(label);
};

const isSystemLabel = (label: StoredLabel): boolean => label.type === 'system';

export const getLabel = (mailbox: DemoMailbox, label: StoredLabel): Response => {
  const tagged = [...mailbox.messages.values()].filter((message) => message.labelIds.has(label.id));
  return json({
    ...label,
    messagesTotal: tagged.length,
    messagesUnread: tagged.filter((message) => message.labelIds.has(UNREAD_LABEL)).length,
  });
};

export const renameLabel = (mailbox: DemoMailbox, label: StoredLabel, payload: unknown): Response => {
  if (isSystemLabel(label)) return failure(400, 'Invalid label');
  const name = isRecord(payload) && typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!name) return failure(400, 'Invalid label name');
  const existing = findLabelByName(mailbox, name);
  if (existing && existing.id !== label.id) return failure(409, 'Label name exists or conflicts');

  label.name = name;
  return json(label);
};

export const deleteLabel = (mailbox: DemoMailbox, label: StoredLabel): Response => {
  if (isSystemLabel(label)) return failure(400, 'Invalid label');
  for (const message of mailbox.messages.values()) message.labelIds.delete(label.id);
  mailbox.labels.delete(label.id);
  return noContent();
};

export const getThread = (mailbox: DemoMailbox, threadId: string, params: URLSearchParams): Response => {
  const messages = [...mailbox.messages.values()]
    .filter((message) => message.threadId === threadId)
    .sort((a, b) => a.time - b.time);
  if (!messages.length) return notFound();
  const format = params.get('format') ?? 'full';
  const headers = params.getAll('metadataHeaders');
  return json({ id: threadId, messages: messages.map((message) => toResource(message, format, headers)) });
};
