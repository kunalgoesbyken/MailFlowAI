import { chunk } from '@/lib/chunk';
import { MessageGoneError } from '@/lib/errors';
import { createGmailService } from '@/services/gmail';
import { gmailClient } from '@/services/gmail/client';
import { isNotFound } from '@/services/gmail/response';
import type { GmailLabel } from '@/services/gmail/labels';
import { SYNC_LABEL } from '../label-name';
import type { LabelStore, MailProvider, MailReader, MailWriter } from '../ports';
import type { LabelRef, ModifyOutcome, Page, Scope } from '../types';
import { GMAIL_CAPABILITIES } from './capabilities';
import { fetchMessageMeta } from './meta';
import { compileGmail } from './search';
import { createGmailSyncStore } from './sync-store';

const labelIdsOf = (scope: Scope): string[] => {
  if (scope.kind === 'system') return [scope.label];
  return scope.kind === 'label' ? [scope.id] : [];
};

const EXCLUDE_SYNC_COPY = `-label:"${SYNC_LABEL}"`;

const withoutSyncCopy = (query: string): string => `${query} ${EXCLUDE_SYNC_COPY}`.trim();

const queryOf = (scope: Scope): string | undefined => (scope.kind === 'all' ? EXCLUDE_SYNC_COPY : undefined);

const toPage = <Item>(items: Item[], cursor: string | null | undefined): Page<Item> => ({ items, cursor: cursor ?? null });

const toLabelRef = ({ id, name, type }: GmailLabel): LabelRef => ({ id, name, system: type === 'system' });

export const createGmailProvider = (token: string): MailProvider => {
  const gmail = createGmailService(token);
  const client = gmailClient(token);

  const reader: MailReader = {
    async profile() {
      const { emailAddress, messagesTotal } = await gmail.getUserProfile();
      return { emailAddress, total: messagesTotal };
    },

    async list(scope, { limit, cursor }) {
      const page = await gmail.listEmails(labelIdsOf(scope), limit, cursor, queryOf(scope));
      return toPage(page.emails, page.nextPageToken);
    },

    async listIds(scope, { limit, cursor }, signal) {
      const page = await gmail.listMessages(labelIdsOf(scope), limit, cursor, signal, queryOf(scope));
      return toPage(
        (page.messages ?? []).map((message) => message.id),
        page.nextPageToken
      );
    },

    async messageRefs(query, { limit, cursor }) {
      const page = await gmail.searchMessageRefs(query, limit, cursor);
      return toPage(page.messages ?? [], page.nextPageToken);
    },

    meta: (id, signal) => fetchMessageMeta(client, id, signal),

    async get(id) {
      try {
        return gmail.parseMessage(await gmail.getMessage(id));
      } catch (error) {
        if (isNotFound(error)) throw new MessageGoneError();
        throw error;
      }
    },

    thread: (threadId) => gmail.getThread(threadId),

    async search(filters, { limit, cursor }) {
      const { query, ignored } = compileGmail(filters);
      const page = await gmail.searchEmails(withoutSyncCopy(query), limit, cursor);
      return { ...toPage(page.emails, page.nextPageToken), ignored };
    },

    async searchNative(text, { limit, cursor }) {
      const page = await gmail.searchEmails(withoutSyncCopy(text), limit, cursor);
      return toPage(page.emails, page.nextPageToken);
    },

    attachment: ({ messageId, attachmentId }) => gmail.getAttachment(messageId, attachmentId),

    async draftIds(messageIds) {
      const wanted = new Set(messageIds);
      const found = new Map<string, string>();
      let cursor: string | undefined;
      do {
        const page = await gmail.listDrafts(cursor);
        for (const { id, message } of page.drafts ?? []) if (wanted.has(message.id)) found.set(message.id, id);
        cursor = found.size < wanted.size ? page.nextPageToken : undefined;
      } while (cursor);
      return found;
    },
  };

  const writer: MailWriter = {
    async modify(ids, { add, remove }) {
      const outcome: ModifyOutcome = { done: [], failed: [], moved: new Map() };
      for (const batch of chunk(ids, GMAIL_CAPABILITIES.modifyBatchLimit)) {
        try {
          await (batch.length === 1 ? gmail.modifyMessage(batch[0], add, remove) : gmail.batchModifyMessages(batch, add, remove));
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

  return { id: 'gmail', capabilities: GMAIL_CAPABILITIES, reader, writer, labels, sync: createGmailSyncStore(gmail) };
};
