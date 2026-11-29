import { Archive, Mail, MailOpen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Email } from '@/types/email';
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

export const runBulkAction = async (action: BulkAction, emails: Email[]): Promise<boolean> => {
  try {
    await action.run(emails);
    toast.success(action.done(emails.length));
    return true;
  } catch (error) {
    toast.error(error instanceof Error ? error.message : `${action.label} failed`);
    return false;
  }
};
