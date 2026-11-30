import type { GmailHeader } from '@/types/email';
import { base64UrlDecode } from '@/lib/base64';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { parseMessage, parseUpload } from './mime';
import {
  ME,
  fileIdFor,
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
const SERVER_SET_HEADERS = ['from', 'date', 'message-id'];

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

type StoredKind = { labels: string[]; idPrefix: string };

const SENT_KIND: StoredKind = { labels: [SYSTEM_LABEL.sent], idPrefix: 'demo-new' };
const DRAFT_KIND: StoredKind = { labels: [SYSTEM_LABEL.draft], idPrefix: 'demo-draft' };
const INSERT_ID_PREFIX = 'demo-insert';

export const draftIdFor = (messageId: string): string => `draft-${messageId}`;

const storeMessage = (mailbox: DemoMailbox, raw: string, metadata: unknown, kind: StoredKind): StoredMessage => {
  const { headers, body, files } = parseMessage(raw);
  mailbox.sequence += 1;
  const id = `${kind.idPrefix}-${mailbox.sequence}`;
  const requestedThread = isRecord(metadata) && typeof metadata.threadId === 'string' ? metadata.threadId : '';
  const threadId = latestInThread(mailbox, requestedThread) ? requestedThread : id;
  const time = Date.now();
  const stored: GmailHeader[] = [
    { name: 'From', value: ME },
    ...headers.filter(({ name }) => !SERVER_SET_HEADERS.includes(name.toLowerCase())),
    { name: 'Date', value: new Date(time).toUTCString() },
    { name: 'Message-ID', value: messageIdFor(id) },
  ];

  const message: StoredMessage = {
    id,
    threadId,
    labelIds: new Set(kind.labels),
    time,
    headers: stored,
    body,
    html: false,
    snippet: toSnippet(body),
    files,
  };
  mailbox.messages.set(id, message);
  return message;
};

const storeSent = (mailbox: DemoMailbox, raw: string, metadata: unknown): Response => {
  const { id, threadId } = storeMessage(mailbox, raw, metadata, SENT_KIND);
  return json({ id, threadId, labelIds: [SYSTEM_LABEL.sent] });
};

export const sendMessage = (mailbox: DemoMailbox, payload: unknown): Response => {
  if (!isRecord(payload) || typeof payload.raw !== 'string') return failure(400, 'Missing raw message');
  return storeSent(mailbox, base64UrlDecode(payload.raw), payload);
};

export const insertMessage = (mailbox: DemoMailbox, payload: unknown): Response => {
  if (!isRecord(payload) || typeof payload.raw !== 'string') return failure(400, 'Missing raw message');
  const labels = stringList(payload.labelIds);
  if (!labels.every((id) => mailbox.labels.has(id))) return failure(400, 'Invalid label');
  const { id, threadId } = storeMessage(mailbox, base64UrlDecode(payload.raw), payload, { labels, idPrefix: INSERT_ID_PREFIX });
  return json({ id, threadId, labelIds: labels });
};

export const trashMessage = (mailbox: DemoMailbox, message: StoredMessage): Response => {
  applyLabels(mailbox, message, [SYSTEM_LABEL.trash], [SYSTEM_LABEL.inbox]);
  return json(toResource(message, 'minimal', []));
};

export const createDraft = (mailbox: DemoMailbox, payload: unknown): Response => {
  const message = isRecord(payload) ? payload.message : null;
  if (!isRecord(message) || typeof message.raw !== 'string') return failure(400, 'Missing raw message');
  const { id, threadId } = storeMessage(mailbox, base64UrlDecode(message.raw), message, DRAFT_KIND);
  return json({ id: draftIdFor(id), message: { id, threadId, labelIds: [SYSTEM_LABEL.draft] } });
};

const draftMessages = (mailbox: DemoMailbox): StoredMessage[] =>
  [...mailbox.messages.values()].filter((message) => message.labelIds.has(SYSTEM_LABEL.draft));

export const listDrafts = (mailbox: DemoMailbox): Response =>
  json({
    drafts: draftMessages(mailbox).map(({ id, threadId }) => ({ id: draftIdFor(id), message: { id, threadId } })),
  });

export const deleteDraft = (mailbox: DemoMailbox, draftId: string): Response => {
  const message = draftMessages(mailbox).find(({ id }) => draftIdFor(id) === draftId);
  if (!message) return notFound();
  mailbox.messages.delete(message.id);
  return noContent();
};

export const sendUpload = (mailbox: DemoMailbox, content: string, contentType: string): Response => {
  const upload = parseUpload(content, contentType);
  if (!upload) return failure(400, 'Invalid upload');
  return storeSent(mailbox, upload.raw, upload.metadata);
};

export const getAttachment = (message: StoredMessage, attachmentId: string): Response => {
  const file = message.files.find((_, index) => fileIdFor(index) === attachmentId);
  return file ? json({ size: file.size, data: file.data }) : notFound();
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
    messagesUnread: tagged.filter((message) => message.labelIds.has(SYSTEM_LABEL.unread)).length,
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
