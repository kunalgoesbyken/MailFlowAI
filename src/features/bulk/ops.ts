import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { plural } from '@/lib/plural';
import { getMailProvider } from '@/features/flow/mail-service';
import { applyMoved } from '@/features/mail/moved';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { LabelChange, ModifyOutcome } from '@/services/mail/types';
import { ALL_LISTS, hideFrom, refsFor, reveal, type Hidden, type ListName } from './list-refs';

export type Revert = () => Promise<void>;

type ChangeOptions = {
  hideIn?: readonly ListName[];
  reveal?: Hidden[];
};

type EmailLabelState = Pick<Email, 'labels' | 'isUnread'>;

const NOTHING_TO_REVERT: Revert = () => Promise.resolve();

const applyChange = (labels: string[], { add, remove }: LabelChange): string[] => {
  const removed = new Set(remove);
  const next = labels.filter((label) => !removed.has(label));
  for (const label of add) if (!next.includes(label)) next.push(label);
  return next;
};

const touchesUnread = ({ add, remove }: LabelChange): boolean => add.includes(SYSTEM_LABEL.unread) || remove.includes(SYSTEM_LABEL.unread);

const withChange = (email: Email, change: LabelChange): Email => {
  const labels = applyChange(email.labels, change);
  return touchesUnread(change) ? { ...email, labels, isUnread: labels.includes(SYSTEM_LABEL.unread) } : { ...email, labels };
};

const restoreLabels = (previous: ReadonlyMap<string, EmailLabelState>, ids: Iterable<string>): void => {
  for (const id of ids) {
    const before = previous.get(id);
    if (before) useAppStore.getState().updateEmail(id, before);
  }
};

const inverseOf = (before: Email, after: Email): LabelChange => ({
  add: before.labels.filter((label) => !after.labels.includes(label)),
  remove: after.labels.filter((label) => !before.labels.includes(label)),
});

const groupByInverse = (befores: Email[], afters: Email[]): { change: LabelChange; emails: Email[] }[] => {
  const groups = new Map<string, { change: LabelChange; emails: Email[] }>();
  befores.forEach((before, index) => {
    const change = inverseOf(before, afters[index]);
    const key = JSON.stringify([[...change.add].sort(), [...change.remove].sort()]);
    const group = groups.get(key) ?? { change, emails: [] };
    group.emails.push(afters[index]);
    groups.set(key, group);
  });
  return [...groups.values()];
};

const revertOf = (befores: Email[], outcome: ModifyOutcome, change: LabelChange, hidden: Hidden[]): Revert => {
  const afters = befores.map((email) => ({ ...withChange(email, change), id: outcome.moved.get(email.id) ?? email.id }));
  const reappearing = hidden.map(({ ref, emails }) => ({
    ref,
    emails: emails.map((email) => ({ ...email, id: outcome.moved.get(email.id) ?? email.id })),
  }));

  return async () => {
    for (const [index, { change: inverse, emails }] of groupByInverse(befores, afters).entries()) {
      await changeLabels(emails, inverse, { reveal: index === 0 ? reappearing : [] });
    }
  };
};

export const changeLabels = async (emails: Email[], change: LabelChange, options: ChangeOptions = {}): Promise<Revert> => {
  if (emails.length === 0) return NOTHING_TO_REVERT;
  const app = useAppStore.getState();
  const previous = new Map(emails.map((email) => [email.id, { labels: email.labels, isUnread: email.isUnread }]));
  const unreveal = reveal(options.reveal ?? []);

  for (const email of emails) {
    const { labels, isUnread } = withChange(email, change);
    app.updateEmail(email.id, touchesUnread(change) ? { labels, isUnread } : { labels });
  }
  const ids = emails.map((email) => email.id);
  const { hidden, restore } = hideFrom(refsFor(options.hideIn ?? []), new Set(ids));

  let outcome: ModifyOutcome;
  try {
    const { writer } = await getMailProvider();
    outcome = await writer.modify(ids, change);
  } catch (error) {
    restore(new Set());
    restoreLabels(previous, ids);
    unreveal();
    throw error;
  }

  applyMoved(outcome.moved);
  if (outcome.failed.length === 0) return revertOf(emails, outcome, change, hidden);

  restore(new Set(outcome.done));
  restoreLabels(previous, outcome.failed);
  throw new Error(`Could not update ${plural(outcome.failed.length, 'message')}`);
};

export const toggleLabel = (emails: Email[], labelId: string): Promise<Revert> => {
  const everyHas = emails.every((email) => email.labels.includes(labelId));
  return everyHas
    ? changeLabels(emails, { add: [], remove: [labelId] })
    : changeLabels(emails.filter((email) => !email.labels.includes(labelId)), { add: [labelId], remove: [] });
};

export const archiveEmails = (emails: Email[]): Promise<Revert> =>
  changeLabels(emails, { add: [], remove: [SYSTEM_LABEL.inbox] }, { hideIn: ['inbox'] });

export const trashEmails = (emails: Email[]): Promise<Revert> =>
  changeLabels(emails, { add: [SYSTEM_LABEL.trash], remove: [] }, { hideIn: ALL_LISTS.filter((list) => list !== 'trash') });

export const moveToInbox = (emails: Email[]): Promise<Revert> =>
  changeLabels(
    emails,
    { add: [SYSTEM_LABEL.inbox], remove: [SYSTEM_LABEL.trash, SYSTEM_LABEL.spam] },
    { hideIn: ['trash', 'spam'] }
  );

export const reportSpam = (emails: Email[]): Promise<Revert> =>
  changeLabels(emails, { add: [SYSTEM_LABEL.spam], remove: [SYSTEM_LABEL.inbox] }, { hideIn: ['inbox'] });

export const setStarred = (emails: Email[], starred: boolean): Promise<Revert> =>
  changeLabels(
    emails,
    starred ? { add: [SYSTEM_LABEL.starred], remove: [] } : { add: [], remove: [SYSTEM_LABEL.starred] },
    starred ? {} : { hideIn: ['starred'] }
  );

export const setRead = (emails: Email[], read: boolean): Promise<Revert> =>
  changeLabels(emails, read ? { add: [], remove: [SYSTEM_LABEL.unread] } : { add: [SYSTEM_LABEL.unread], remove: [] });

export const deleteForever = async (emails: Email[]): Promise<void> => {
  if (emails.length === 0) return;
  const ids = emails.map((email) => email.id);
  const { restore } = hideFrom(refsFor(ALL_LISTS), new Set(ids));
  let outcome: ModifyOutcome;
  try {
    const { writer } = await getMailProvider();
    outcome = await writer.deleteForever(ids);
  } catch (error) {
    restore(new Set());
    throw error;
  }
  if (outcome.failed.length === 0) return;
  restore(new Set(outcome.done));
  throw new Error(`Could not delete ${plural(outcome.failed.length, 'message')}`);
};

export const discardDrafts = async (emails: Email[]): Promise<void> => {
  if (emails.length === 0) return;
  const { reader, writer } = await getMailProvider();
  const draftIds = await reader.draftIds(emails.map((email) => email.id));
  const { restore } = hideFrom(refsFor(ALL_LISTS), new Set(draftIds.keys()));
  const failed = new Set<string>();
  for (const [messageId, draftId] of draftIds) {
    try {
      await writer.deleteDraft(draftId);
    } catch {
      failed.add(messageId);
    }
  }
  if (failed.size === 0) return;
  restore(new Set([...draftIds.keys()].filter((id) => !failed.has(id))));
  throw new Error(`Could not discard ${plural(failed.size, 'draft')}`);
};
