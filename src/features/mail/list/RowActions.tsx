import type { MouseEvent } from 'react';
import { Archive, ArchiveRestore, Clock, Mail, MailOpen, ShieldCheck, Trash, Trash2, type LucideIcon } from 'lucide-react';
import type { Email } from '@/types/email';
import { IconButton } from '@/components/ui/icon-button';
import { DELETE_FOREVER, DISCARD_DRAFTS, performBulkAction } from '@/features/bulk/actions';
import { requestSnooze } from '@/features/flow/selection';
import { archiveEmail, deleteEmail, markAsRead, moveEmailToInbox } from '../actions';
import { kindOf } from '../email-state';

type RowActionsProps = {
  email: Email;
  once: (action: () => void) => (event: MouseEvent) => void;
};

type RowAction = { icon: LucideIcon; name: string; run: () => void };

export const rowActionName = (action: string, email: Email): string => `${action} ${email.subject || '(no subject)'}`;

const readAction = (email: Email): RowAction => ({
  icon: email.isUnread ? MailOpen : Mail,
  name: email.isUnread ? 'Mark as read' : 'Mark as unread',
  run: () => void markAsRead(email.id, email.isUnread),
});

const actionsFor = (email: Email): RowAction[] => {
  switch (kindOf(email)) {
    case 'trash':
      return [
        { icon: ArchiveRestore, name: 'Move to inbox', run: () => void moveEmailToInbox(email.id) },
        { icon: Trash, name: 'Delete forever', run: () => void performBulkAction(DELETE_FOREVER, [email]) },
        readAction(email),
      ];
    case 'spam':
      return [
        { icon: ShieldCheck, name: 'Not spam', run: () => void moveEmailToInbox(email.id) },
        { icon: Trash, name: 'Delete forever', run: () => void performBulkAction(DELETE_FOREVER, [email]) },
      ];
    case 'draft':
      return [{ icon: Trash2, name: 'Discard draft', run: () => void performBulkAction(DISCARD_DRAFTS, [email]) }];
    case 'normal':
      return [
        { icon: Archive, name: 'Archive', run: () => void archiveEmail(email.id) },
        { icon: Trash2, name: 'Delete', run: () => void deleteEmail(email.id) },
        readAction(email),
        { icon: Clock, name: 'Snooze', run: () => requestSnooze(email.id) },
      ];
  }
};

export function RowActions({ email, once }: RowActionsProps) {
  return (
    <div className="absolute inset-y-0 end-0 z-10 hidden items-center gap-0.5 bg-inherit pe-2 ps-1 @xl:pointer-fine:group-focus-within:flex @xl:pointer-fine:group-hover:flex">
      {actionsFor(email).map(({ icon, name, run }) => (
        <IconButton key={name} icon={icon} label={rowActionName(name, email)} tabIndex={-1} onClick={once(run)} />
      ))}
    </div>
  );
}
