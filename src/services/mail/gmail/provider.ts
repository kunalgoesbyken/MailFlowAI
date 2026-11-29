import { chunk } from '@/lib/chunk';
import { createGmailService } from '@/services/gmail';
import { createCleanupApi } from '@/services/gmail/cleanup';
import type { GmailLabel } from '@/services/gmail/labels';
import type { LabelStore, MailProvider, MailReader, MailWriter } from '../ports';
import type { LabelRef, ModifyOutcome, Page, Scope } from '../types';
import { GMAIL_CAPABILITIES } from './capabilities';
import { META_HEADERS, toMessageMeta } from './meta';
import { compileGmail } from './search';

const labelIdsOf = (scope: Scope): string[] => {
  if (scope.kind === 'system') return [scope.label];
  return scope.kind === 'label' ? [scope.id] : [];
};

const toPage = <Item>(items: Item[], cursor: string | null | undefined): Page<Item> => ({ items, cursor: cursor ?? null });

const toLabelRef = ({ id, name, type }: GmailLabel): LabelRef => ({ id, name, system: type === 'system' });

export const createGmailProvider = (token: string): MailProvider => {
  const gmail = createGmailService(token);
  const metadata = createCleanupApi(token);

  const reader: MailReader = {
    async profile() {
      const { emailAddress, messagesTotal } = await gmail.getUserProfile();
      return { emailAddress, total: messagesTotal };
    },

    async list(scope, { limit, cursor }) {
      const page = await gmail.listEmails(labelIdsOf(scope), limit, cursor);
      return toPage(page.emails, page.nextPageToken);
    },

    async listIds(scope, { limit, cursor }, signal) {
      const page = await gmail.listMessages(labelIdsOf(scope), limit, cursor, signal);
      return toPage(
        (page.messages ?? []).map((message) => message.id),
        page.nextPageToken
      );
    },

    async meta(id, signal) {
      return toMessageMeta(await metadata.getMetadata(id, META_HEADERS, signal));
    },

    async get(id) {
      return gmail.parseMessage(await gmail.getMessage(id));
    },

    thread: (threadId) => gmail.getThread(threadId),

    async search(filters, { limit, cursor }) {
      const { query, ignored } = compileGmail(filters);
      const page = await gmail.searchEmails(query, limit, cursor);
      return { ...toPage(page.emails, page.nextPageToken), ignored };
    },

    async searchNative(text, { limit, cursor }) {
      const page = await gmail.searchEmails(text, limit, cursor);
      return toPage(page.emails, page.nextPageToken);
    },

    attachment: ({ messageId, attachmentId }) => gmail.getAttachment(messageId, attachmentId),
  };

  const writer: MailWriter = {
    async modify(ids, { add, remove }) {
      const outcome: ModifyOutcome = { done: [], failed: [], moved: new Map() };
      for (const batch of chunk(ids, GMAIL_CAPABILITIES.modifyBatchLimit)) {
        try {
          await gmail.batchModifyMessages(batch, add, remove);
          outcome.done.push(...batch);
        } catch {
          outcome.failed.push(...batch);
        }
      }
      return outcome;
    },

    send: (message) => gmail.sendEmail(message),

    createDraft: (message) => gmail.createDraft(message),

    deleteDraft: (id) => gmail.deleteDraft(id),
  };

  const labels: LabelStore = {
    async list() {
      return (await gmail.listLabels()).map(toLabelRef);
    },

    async create(name) {
      return toLabelRef(await gmail.createLabel(name));
    },

    ensure: (name) => gmail.ensureLabel(name),

    async rename(id, name) {
      return toLabelRef(await gmail.updateLabel(id, name));
    },

    remove: (id) => gmail.deleteLabel(id),

    async counts(labelId, signal) {
      const { messagesTotal, messagesUnread } = await gmail.getLabelCounts(labelId, signal);
      return { total: messagesTotal, unread: messagesUnread };
    },
  };

  return { id: 'gmail', capabilities: GMAIL_CAPABILITIES, reader, writer, labels };
};
