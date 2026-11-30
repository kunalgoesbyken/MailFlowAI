import type { Email } from '@/types/email';
import { senderLabel } from '@/lib/sender';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { kindOf } from '../email-state';

const NO_RECIPIENT = '(no recipient)';

const recipientsOf = (email: Email): string =>
  email.to.map(senderLabel).join(', ') || NO_RECIPIENT;

const isSentByMe = ({ labels }: Email): boolean => labels.includes(SYSTEM_LABEL.sent) && !labels.includes(SYSTEM_LABEL.inbox);

export function RowParticipants({ email }: { email: Email }) {
  if (kindOf(email) === 'draft') {
    return (
      <>
        <span className="text-error">Draft</span>
        {email.to.length > 0 && `, ${recipientsOf(email)}`}
      </>
    );
  }
  return <>{isSentByMe(email) ? `To: ${recipientsOf(email)}` : senderLabel(email.from)}</>;
}
