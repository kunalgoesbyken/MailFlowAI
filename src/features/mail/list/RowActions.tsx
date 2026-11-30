import type { MouseEvent } from 'react';
import { Archive, ArchiveRestore, Clock, Mail, MailOpen, ShieldCheck, Trash2, type LucideIcon } from 'lucide-react';
import type { Email } from '@/types/email';
import { IconButton } from '@/components/ui/icon-button';
import { DISCARD_DRAFTS, performBulkAction } from '@/features/bulk/actions';
import { requestSnooze } from '@/features/flow/selection';
import { archiveEmail, deleteEmail, markAsRead, moveEmailToInbox } from '../actions';
import { kindOf } from '../email-state';

type RowActionsProps = {
  email: Email;
  once: (action: () => void) => (event: MouseEvent) => void;
};

export type RowAction = { icon: LucideIcon; name: string; run: () => unknown };

export const rowActionName = (action: string, email: Email): string => `${action} ${email.subject || '(no subject)'}`;

const readAction = (email: Email): RowAction => ({
  icon: email.isUnread ? MailOpen : Mail,
  name: email.isUnread ? 'Mark as read' : 'Mark as unread',
  run: () => markAsRead(email.id, email.isUnread),
});

const actionsFor = (email: Email): RowAction[] => {
  switch (kindOf(email)) {
    case 'trash':
      return [
        { icon: ArchiveRestore, name: 'Move to inbox', run: () => moveEmailToInbox(email.id) },
        readAction(email),
      ];
    case 'spam':
      return [
        { icon: ShieldCheck, name: 'Not spam', run: () => moveEmailToInbox(email.id) },
      ];
    case 'draft':
      return [{ icon: Trash2, name: 'Discard draft', run: () => performBulkAction(DISCARD_DRAFTS, [email]) }];
    case 'normal':
      return [
        { icon: Archive, name: 'Archive', run: () => archiveEmail(email.id) },
        { icon: Trash2, name: 'Delete', run: () => deleteEmail(email.id) },
        readAction(email),
        { icon: Clock, name: 'Snooze', run: () => requestSnooze(email.id) },
      ];
  }
};

export const swipeActionOf = (email: Email): RowAction | null => (kindOf(email) === 'draft' ? null : actionsFor(email)[0]);

export function RowActions({ email, once }: RowActionsProps) {
  return (
    <div className="absolute inset-y-0 end-0 z-10 hidden items-center gap-0.5 bg-inherit pe-2 ps-1 md:@xl:pointer-fine:group-focus-within:flex md:@xl:pointer-fine:group-hover:flex">
      {actionsFor(email).map(({ icon, name, run }) => (
        <IconButton key={name} icon={icon} label={rowActionName(name, email)} tabIndex={-1} onClick={once(run)} />
      ))}
    </div>
  );
}
