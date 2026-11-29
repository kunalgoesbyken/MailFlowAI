import type { Email } from '@/types/email';
import type { LabelStore, MailProvider, MailReader, MailWriter } from '@/services/mail/ports';
import { SEARCH_FIELDS, type SearchField, type SearchFilters } from '@/services/mail/search/filters';
import type { LabelChange, MessageMeta, ModifyOutcome, OutgoingMessage, Page } from '@/services/mail/types';
import type { DemoProfile } from './profiles';

const INACTIVE_FILTERS: SearchFilters = {
  words: [],
  excludeWords: [],
  from: [],
  to: [],
  subject: [],
  labels: [],
  hasAttachment: false,
  fileType: '',
  after: '',
  before: '',
  status: [],
  folder: 'any',
  category: 'any',
  largerThanMb: 0,
};

const isActive = (filters: SearchFilters, field: SearchField): boolean => {
  const value = filters[field];
  return Array.isArray(value) ? value.length > 0 : value !== INACTIVE_FILTERS[field];
};

const withoutFields = (filters: SearchFilters, fields: readonly SearchField[]): SearchFilters => ({
  ...filters,
  ...Object.fromEntries(fields.map((field) => [field, INACTIVE_FILTERS[field]])),
});

const failedOutcome = (id: string): ModifyOutcome => ({ done: [], failed: [id], moved: new Map() });

const mergeOutcomes = (outcomes: ModifyOutcome[]): ModifyOutcome => ({
  done: outcomes.flatMap((outcome) => outcome.done),
  failed: outcomes.flatMap((outcome) => outcome.failed),
  moved: new Map(outcomes.flatMap((outcome) => [...outcome.moved])),
});

export const withDemoProfile = (base: MailProvider, { capabilities, hiddenLabels }: DemoProfile): MailProvider => {
  const hidden = new Set(hiddenLabels);
  const unsearchable = SEARCH_FIELDS.filter((field) => !capabilities.searchFields.includes(field));
  const ownThreads = capabilities.threads === 'none';

  const visibleLabels = (labels: string[]): string[] => labels.filter((label) => !hidden.has(label));
  const threadOf = (id: string, threadId: string): string => (ownThreads ? id : threadId);

  const reshape = (email: Email): Email => ({
    ...email,
    labels: visibleLabels(email.labels),
    threadId: threadOf(email.id, email.threadId),
  });

  const reshapePage = (page: Page<Email>): Page<Email> => ({ ...page, items: page.items.map(reshape) });

  const reshapeMeta = (meta: MessageMeta): MessageMeta => ({
    ...meta,
    labels: visibleLabels(meta.labels),
    threadId: threadOf(meta.id, meta.threadId),
  });

  const reader: MailReader = {
    ...base.reader,
    list: async (scope, request) => reshapePage(await base.reader.list(scope, request)),
    meta: async (id, signal) => reshapeMeta(await base.reader.meta(id, signal)),
    get: async (id) => reshape(await base.reader.get(id)),
    thread: async (threadId) => (ownThreads ? [reshape(await base.reader.get(threadId))] : (await base.reader.thread(threadId)).map(reshape)),
    async search(filters, request) {
      const page = await base.reader.search(withoutFields(filters, unsearchable), request);
      const dropped = unsearchable.filter((field) => isActive(filters, field));
      return { ...reshapePage(page), ignored: [...dropped, ...page.ignored] };
    },
    searchNative: async (text, request) => reshapePage(await base.reader.searchNative(text, request)),
  };

  const modifyInFolder = async (id: string, change: LabelChange, userLabels: Set<string>, folder: string): Promise<ModifyOutcome> => {
    try {
      const { labels } = await base.reader.get(id);
      const evicted = labels.filter((label) => userLabels.has(label) && label !== folder);
      return await base.writer.modify([id], {
        add: change.add.filter((label) => !userLabels.has(label) || label === folder),
        remove: [...new Set([...change.remove, ...evicted])],
      });
    } catch {
      return failedOutcome(id);
    }
  };

  const modify = async (ids: string[], change: LabelChange): Promise<ModifyOutcome> => {
    if (capabilities.multiLabel || change.add.length === 0) return base.writer.modify(ids, change);
    const userLabels = new Set((await base.labels.list()).filter((label) => !label.system).map((label) => label.id));
    const folder = change.add.find((label) => userLabels.has(label));
    if (folder === undefined) return base.writer.modify(ids, change);
    const outcomes: ModifyOutcome[] = [];
    for (const id of ids) outcomes.push(await modifyInFolder(id, change, userLabels, folder));
    return mergeOutcomes(outcomes);
  };

  const send = async (message: OutgoingMessage) => {
    const bytes = (message.attachments ?? []).reduce((total, attachment) => total + attachment.data.size, 0);
    if (bytes > capabilities.maxSendBytes) throw new Error('Attachments are over the size limit for this account');
    const sent = await base.writer.send(ownThreads ? { ...message, threadId: undefined } : message);
    return { ...sent, threadId: threadOf(sent.id, sent.threadId) };
  };

  const writer: MailWriter = { ...base.writer, modify, send };

  const labels: LabelStore = capabilities.counts ? base.labels : { ...base.labels, counts: async () => null };

  return { ...base, capabilities, reader, writer, labels };
};
