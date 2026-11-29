import { Archive, ArchiveRestore, Mail, MailOpen, ShieldCheck, Trash2, Trash } from 'lucide-react';
import { toast } from 'sonner';
import type { Email } from '@/types/email';
import { toastError } from '@/lib/error-message';
import { plural } from '@/lib/plural';
import { kindOf, type MailKind } from '@/features/mail/email-state';
import { useMultiSelect } from './multi-select';
import { archiveEmails, deleteForever, discardDrafts, moveToInbox, setRead, trashEmails, type Revert } from './ops';
import { showUndoToast } from './undo';
import { useConfirmAction } from './confirm-action';

export type BulkAction = {
  label: string;
  icon: typeof Archive;
  run: (emails: Email[]) => Promise<Revert | void>;
  done: (count: number) => string;
  clears: boolean;
  confirm?: { title: (count: number) => string; description: string };
};

const messages = (count: number): string => plural(count, 'message');

export const ARCHIVE: BulkAction = {
  label: 'Archive',
  icon: Archive,
  run: archiveEmails,
  done: (count) => `Archived ${messages(count)}`,
  clears: true,
};

export const TRASH: BulkAction = {
  label: 'Move to trash',
  icon: Trash2,
  run: trashEmails,
  done: (count) => `Moved ${messages(count)} to trash`,
  clears: true,
};

export const MARK_READ: BulkAction = {
  label: 'Mark as read',
  icon: MailOpen,
  run: (emails) => setRead(emails, true),
  done: (count) => `Marked ${messages(count)} as read`,
  clears: false,
};

export const MARK_UNREAD: BulkAction = {
  label: 'Mark as unread',
  icon: Mail,
  run: (emails) => setRead(emails, false),
  done: (count) => `Marked ${messages(count)} as unread`,
  clears: false,
};

export const MOVE_TO_INBOX: BulkAction = {
  label: 'Move to inbox',
  icon: ArchiveRestore,
  run: moveToInbox,
  done: (count) => `Moved ${messages(count)} to inbox`,
  clears: true,
};

export const NOT_SPAM: BulkAction = {
  label: 'Not spam',
  icon: ShieldCheck,
  run: moveToInbox,
  done: (count) => `Moved ${messages(count)} to inbox`,
  clears: true,
};

export const DELETE_FOREVER: BulkAction = {
  label: 'Delete forever',
  icon: Trash,
  run: deleteForever,
  done: (count) => `Deleted ${messages(count)} forever`,
  clears: true,
  confirm: {
    title: (count) => `Delete ${messages(count)} forever?`,
    description: 'This cannot be undone. The messages are removed from your mailbox for good.',
  },
};

export const DISCARD_DRAFTS: BulkAction = {
  label: 'Discard drafts',
  icon: Trash2,
  run: discardDrafts,
  done: (count) => `Discarded ${plural(count, 'draft')}`,
  clears: true,
};

const ACTIONS_BY_KIND: Record<MailKind, BulkAction[]> = {
  normal: [ARCHIVE, TRASH, MARK_READ, MARK_UNREAD],
  trash: [MOVE_TO_INBOX, DELETE_FOREVER, MARK_READ, MARK_UNREAD],
  spam: [NOT_SPAM, DELETE_FOREVER, MARK_READ, MARK_UNREAD],
  draft: [DISCARD_DRAFTS],
};

export const bulkActionsFor = (emails: Email[]): BulkAction[] => {
  const kinds = new Set(emails.map(kindOf));
  return ACTIONS_BY_KIND[kinds.size === 1 ? [...kinds][0] : 'normal'];
};

export const runAction = async (run: () => Promise<Revert | void>, done: string, failure: string): Promise<boolean> => {
  try {
    const revert = await run();
    if (revert) showUndoToast(done, revert);
    else toast.success(done);
    return true;
  } catch (error) {
    toastError(error, failure);
    return false;
  }
};

export const runBulkAction = (action: BulkAction, emails: Email[]): Promise<boolean> =>
  runAction(() => action.run(emails), action.done(emails.length), `${action.label} failed`);

export const performBulkAction = async (action: BulkAction, emails: Email[]): Promise<boolean> => {
  if (action.confirm) {
    useConfirmAction.getState().ask(action, emails);
    return false;
  }
  return executeBulkAction(action, emails);
};

export const executeBulkAction = async (action: BulkAction, emails: Email[]): Promise<boolean> => {
  const done = await runBulkAction(action, emails);
  if (done && action.clears) useMultiSelect.getState().setMany(emails.map((email) => email.id), false);
  return done;
};
