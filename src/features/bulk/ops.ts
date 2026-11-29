import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { BATCH_MODIFY_LIMIT } from '@/services/gmail/cleanup';
import { getMailService } from '@/features/flow/mail-service';

const INBOX = 'INBOX';
const UNREAD = 'UNREAD';
const TRASH = 'TRASH';

type LabelChange = { add: string[]; remove: string[] };
type ListName = 'inbox' | 'sent' | 'results';

const chunk = <T>(items: T[], size: number): T[][] => {
  const parts: T[][] = [];
  for (let start = 0; start < items.length; start += size) parts.push(items.slice(start, start + size));
  return parts;
};

const applyChange = (labels: string[], { add, remove }: LabelChange): string[] => {
  const removed = new Set(remove);
  const next = labels.filter((label) => !removed.has(label));
  for (const label of add) if (!next.includes(label)) next.push(label);
  return next;
};

const touchesUnread = ({ add, remove }: LabelChange): boolean => add.includes(UNREAD) || remove.includes(UNREAD);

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

export const changeLabels = async (emails: Email[], change: LabelChange, hideIn: ListName[] = []): Promise<void> => {
  if (emails.length === 0) return;
  const gmail = await getMailService();
  const app = useAppStore.getState();
  const previous = new Map(emails.map((email) => [email.id, { labels: email.labels, isUnread: email.isUnread }]));

  for (const email of emails) {
    const labels = applyChange(email.labels, change);
    app.updateEmail(email.id, touchesUnread(change) ? { labels, isUnread: labels.includes(UNREAD) } : { labels });
  }
  const ids = emails.map((email) => email.id);
  const unhide = hideFrom(hideIn, new Set(ids));

  let applied = 0;
  try {
    for (const part of chunk(ids, BATCH_MODIFY_LIMIT)) {
      await gmail.batchModifyMessages(part, change.add, change.remove);
      applied += part.length;
    }
  } catch (error) {
    unhide(new Set(ids.slice(0, applied)));
    for (const id of ids.slice(applied)) {
      const before = previous.get(id);
      if (before) useAppStore.getState().updateEmail(id, before);
    }
    throw error;
  }
};

export const toggleLabel = (emails: Email[], labelId: string): Promise<void> => {
  const everyHas = emails.every((email) => email.labels.includes(labelId));
  return everyHas
    ? changeLabels(emails, { add: [], remove: [labelId] })
    : changeLabels(emails.filter((email) => !email.labels.includes(labelId)), { add: [labelId], remove: [] });
};

export const archiveEmails = (emails: Email[]): Promise<void> =>
  changeLabels(emails, { add: [], remove: [INBOX] }, ['inbox']);

export const trashEmails = (emails: Email[]): Promise<void> =>
  changeLabels(emails, { add: [TRASH], remove: [] }, ['inbox', 'sent', 'results']);

export const setRead = (emails: Email[], read: boolean): Promise<void> =>
  changeLabels(emails, read ? { add: [], remove: [UNREAD] } : { add: [UNREAD], remove: [] });
