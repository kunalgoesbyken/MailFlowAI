import { Archive, Mail, MailOpen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Email } from '@/types/email';
import { toastError } from '@/lib/error-message';
import { plural } from '@/lib/plural';
import { archiveEmails, setRead, trashEmails } from './ops';

export type BulkAction = {
  label: string;
  icon: typeof Archive;
  run: (emails: Email[]) => Promise<void>;
  done: (count: number) => string;
  clears: boolean;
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

export const BULK_ACTIONS: BulkAction[] = [ARCHIVE, TRASH, MARK_READ, MARK_UNREAD];

export const runAction = async (run: () => Promise<void>, done: string, failure: string): Promise<boolean> => {
  try {
    await run();
    toast.success(done);
    return true;
  } catch (error) {
    toastError(error, failure);
    return false;
  }
};

export const runBulkAction = (action: BulkAction, emails: Email[]): Promise<boolean> =>
  runAction(() => action.run(emails), action.done(emails.length), `${action.label} failed`);
