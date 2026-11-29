import type { MouseEvent } from 'react';
import { Archive, Clock, Mail, MailOpen, Trash2 } from 'lucide-react';
import type { Email } from '@/types/email';
import { IconButton } from '@/components/ui/icon-button';
import { requestSnooze } from '@/features/flow/selection';
import { archiveEmail, deleteEmail, markAsRead } from '../actions';

type RowActionsProps = {
  email: Email;
  once: (action: () => void) => (event: MouseEvent) => void;
};

export const rowActionName = (action: string, email: Email): string => `${action} ${email.subject || '(no subject)'}`;

export function RowActions({ email, once }: RowActionsProps) {
  const readAction = email.isUnread ? 'Mark as read' : 'Mark as unread';

  return (
    <div className="absolute inset-y-0 end-0 z-10 hidden items-center gap-0.5 bg-inherit pe-2 ps-1 @xl:pointer-fine:group-focus-within:flex @xl:pointer-fine:group-hover:flex">
      <IconButton icon={Archive} label={rowActionName('Archive', email)} tabIndex={-1} onClick={once(() => archiveEmail(email.id))} />
      <IconButton icon={Trash2} label={rowActionName('Delete', email)} tabIndex={-1} onClick={once(() => deleteEmail(email.id))} />
      <IconButton
        icon={email.isUnread ? MailOpen : Mail}
        label={rowActionName(readAction, email)}
        tabIndex={-1}
        onClick={once(() => markAsRead(email.id, email.isUnread))}
      />
      <IconButton icon={Clock} label={rowActionName('Snooze', email)} tabIndex={-1} onClick={once(() => requestSnooze(email.id))} />
    </div>
  );
}
