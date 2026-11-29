import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { plural } from '@/lib/plural';
import { getMailProvider } from '@/features/flow/mail-service';
import { applyMoved } from '@/features/mail/moved';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { LabelChange, ModifyOutcome } from '@/services/mail/types';

type ListName = 'inbox' | 'sent' | 'results';

type EmailLabelState = Pick<Email, 'labels' | 'isUnread'>;

const applyChange = (labels: string[], { add, remove }: LabelChange): string[] => {
  const removed = new Set(remove);
  const next = labels.filter((label) => !removed.has(label));
  for (const label of add) if (!next.includes(label)) next.push(label);
  return next;
};

const touchesUnread = ({ add, remove }: LabelChange): boolean => add.includes(SYSTEM_LABEL.unread) || remove.includes(SYSTEM_LABEL.unread);

const readList = (name: ListName): Email[] => {
  const { emails, search } = useAppStore.getState();
  return name === 'results' ? search.results : emails[name];
};

const writeList = (name: ListName, list: Email[]): void => {
  if (name === 'results') {
    useAppStore.setState((state) => ({ search: { ...state.search, results: list } }));
    return;
  }
  useAppStore.getState().setEmails(name, list);
};

const hideFrom = (lists: ListName[], ids: ReadonlySet<string>): ((stayHidden: ReadonlySet<string>) => void) => {
  const restores = lists.map((name) => {
    const before = readList(name);
    const after = before.filter((email) => !ids.has(email.id));
    if (after.length === before.length) return () => undefined;
    writeList(name, after);
    return (stayHidden: ReadonlySet<string>) => {
      if (readList(name) === after) writeList(name, before.filter((email) => !stayHidden.has(email.id)));
    };
  });
  return (stayHidden) => restores.forEach((restore) => restore(stayHidden));
};

const restoreLabels = (previous: ReadonlyMap<string, EmailLabelState>, ids: Iterable<string>): void => {
  for (const id of ids) {
    const before = previous.get(id);
    if (before) useAppStore.getState().updateEmail(id, before);
  }
};

export const changeLabels = async (emails: Email[], change: LabelChange, hideIn: ListName[] = []): Promise<void> => {
  if (emails.length === 0) return;
  const app = useAppStore.getState();
  const previous = new Map(emails.map((email) => [email.id, { labels: email.labels, isUnread: email.isUnread }]));

  for (const email of emails) {
    const labels = applyChange(email.labels, change);
    app.updateEmail(email.id, touchesUnread(change) ? { labels, isUnread: labels.includes(SYSTEM_LABEL.unread) } : { labels });
  }
  const ids = emails.map((email) => email.id);
  const unhide = hideFrom(hideIn, new Set(ids));

  let outcome: ModifyOutcome;
  try {
    const { writer } = await getMailProvider();
    outcome = await writer.modify(ids, change);
  } catch (error) {
    unhide(new Set());
    restoreLabels(previous, ids);
    throw error;
  }

  applyMoved(outcome.moved);
  if (outcome.failed.length === 0) return;

  unhide(new Set(outcome.done));
  restoreLabels(previous, outcome.failed);
  throw new Error(`Could not update ${plural(outcome.failed.length, 'message')}`);
};

export const toggleLabel = (emails: Email[], labelId: string): Promise<void> => {
  const everyHas = emails.every((email) => email.labels.includes(labelId));
  return everyHas
    ? changeLabels(emails, { add: [], remove: [labelId] })
    : changeLabels(emails.filter((email) => !email.labels.includes(labelId)), { add: [labelId], remove: [] });
};

export const archiveEmails = (emails: Email[]): Promise<void> =>
  changeLabels(emails, { add: [], remove: [SYSTEM_LABEL.inbox] }, ['inbox']);

export const trashEmails = (emails: Email[]): Promise<void> =>
  changeLabels(emails, { add: [SYSTEM_LABEL.trash], remove: [] }, ['inbox', 'sent', 'results']);

export const setRead = (emails: Email[], read: boolean): Promise<void> =>
  changeLabels(emails, read ? { add: [], remove: [SYSTEM_LABEL.unread] } : { add: [SYSTEM_LABEL.unread], remove: [] });
