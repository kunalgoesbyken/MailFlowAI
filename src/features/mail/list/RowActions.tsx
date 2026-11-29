import type { MouseEvent } from 'react';
import { Archive, Clock, Mail, MailOpen, Trash2 } from 'lucide-react';
import type { Email } from '@/types/email';
import { Button } from '@/components/ui/button';
import { requestSnooze } from '@/features/flow/selection';
import { archiveEmail, deleteEmail, markAsRead } from '../actions';

type RowActionsProps = {
  email: Email;
  once: (action: () => void) => (event: MouseEvent) => void;
};

export const rowActionName = (action: string, email: Email): string => `${action} ${email.subject || '(no subject)'}`;

export function RowActions({ email, once }: RowActionsProps) {
  return (
    <div className="absolute inset-y-0 end-0 z-10 hidden items-center gap-0.5 bg-inherit pe-2 ps-1 pointer-fine:md:group-focus-within:flex pointer-fine:md:group-hover:flex">
      <Button variant="ghost" size="icon" aria-label={rowActionName('Archive', email)} tabIndex={-1} onClick={once(() => archiveEmail(email.id))}>
        <Archive />
      </Button>
      <Button variant="ghost" size="icon" aria-label={rowActionName('Delete', email)} tabIndex={-1} onClick={once(() => deleteEmail(email.id))}>
        <Trash2 />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={rowActionName(email.isUnread ? 'Mark as read' : 'Mark as unread', email)}
        tabIndex={-1}
        onClick={once(() => markAsRead(email.id, email.isUnread))}
      >
        {email.isUnread ? <MailOpen /> : <Mail />}
      </Button>
      <Button variant="ghost" size="icon" aria-label={rowActionName('Snooze', email)} tabIndex={-1} onClick={once(() => requestSnooze(email.id))}>
        <Clock />
      </Button>
    </div>
  );
}
