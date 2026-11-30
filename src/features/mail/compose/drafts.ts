import { toast } from 'sonner';
import { useAppStore } from '@/store';
import type { Email, ReplyTarget } from '@/types/email';
import { toastError } from '@/lib/error-message';
import { htmlToText } from '@/lib/html-text';
import { senderWithAddress } from '@/lib/sender';
import { clearComposeAttachments } from '@/features/attachments/compose-store';
import { ALL_LISTS, hideFrom, refsFor } from '@/features/bulk/list-refs';
import { getMailProvider } from '@/features/flow/mail-service';
import { NO_SUBJECT } from '@/services/gmail/parsers';
import type { OutgoingMessage } from '@/services/mail/types';
import { normalizeRecipients } from './recipients';

export type DraftContent = {
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  replyTo?: ReplyTarget;
};

type SavedId = Promise<string | null>;

const saved = new Map<string, SavedId>();
const listedAs = new Map<string, string>();

const recipientList = (value: string): string[] => {
  const normalized = normalizeRecipients(value);
  return normalized ? [normalized] : [];
};

const toOutgoing = ({ to, cc, bcc, subject, body, replyTo }: DraftContent): OutgoingMessage => ({
  to: recipientList(to),
  cc: recipientList(cc),
  bcc: recipientList(bcc),
  subject,
  body,
  threadId: replyTo?.threadId,
  inReplyTo: replyTo?.messageId,
  references: replyTo?.references,
});

const enqueue = (key: string, step: (previousId: string | null) => SavedId): SavedId => {
  const next = (saved.get(key) ?? Promise.resolve(null)).then(step);
  saved.set(key, next);
  return next;
};

export const registerSavedDraft = (key: string, draftId: string): void => {
  saved.set(key, Promise.resolve(draftId));
};

export const saveDraft = async (key: string, content: DraftContent): Promise<void> => {
  const id = await enqueue(key, async (previousId) => {
    try {
      const { writer } = await getMailProvider();
      const created = await writer.createDraft(toOutgoing(content));
      if (previousId) await writer.deleteDraft(previousId).catch(() => undefined);
      return created.id;
    } catch (error) {
      toastError(error, 'Could not save your draft');
      return previousId;
    }
  });
  if (id) toast('Draft saved');
};

const hideListedDraft = (key: string): void => {
  const messageId = listedAs.get(key);
  if (messageId === undefined) return;
  listedAs.delete(key);
  hideFrom(refsFor(ALL_LISTS), new Set([messageId]));
};

export const discardSavedDraft = async (key: string): Promise<void> => {
  const settled = enqueue(key, async (previousId) => {
    if (!previousId) return null;
    try {
      const { writer } = await getMailProvider();
      await writer.deleteDraft(previousId);
      hideListedDraft(key);
      return null;
    } catch {
      return previousId;
    }
  });
  if ((await settled) === null && saved.get(key) === settled) saved.delete(key);
};

const keyHolding = async (draftId: string): Promise<string | null> => {
  for (const [key, id] of saved) if ((await id) === draftId) return key;
  return null;
};

const dropDuplicateKey = async (draftId: string): Promise<void> => {
  const other = await keyHolding(draftId);
  if (!other) return;
  saved.delete(other);
  listedAs.delete(other);
  useAppStore.setState((state) => (state.unsentDraft?.draftKey === other ? { unsentDraft: null } : state));
};

const textOf = (email: Email): string => (email.bodyIsHtml ? htmlToText(email.body).trim() : email.body);

const recipientsText = (people: Email['to']): string => normalizeRecipients(people.map(senderWithAddress).join(', '));

const replyTargetOf = ({ threadId, references }: Email): ReplyTarget | undefined => {
  const ids = (references ?? '').split(/\s+/).filter(Boolean);
  const parent = ids.pop();
  return parent ? { threadId, messageId: parent, references: ids.join(' ') || undefined } : undefined;
};

export const openDraftInCompose = async (email: Email): Promise<void> => {
  const { reader } = await getMailProvider();
  const draftId = (await reader.draftIds([email.id])).get(email.id);
  const draftKey = crypto.randomUUID();
  if (draftId) {
    await dropDuplicateKey(draftId);
    registerSavedDraft(draftKey, draftId);
    listedAs.set(draftKey, email.id);
  }
  clearComposeAttachments();
  useAppStore.getState().openCompose({
    draftKey,
    to: recipientsText(email.to),
    cc: recipientsText(email.cc ?? []),
    subject: email.subject === NO_SUBJECT ? '' : email.subject,
    body: textOf(email),
    replyTo: replyTargetOf(email),
  });
};
