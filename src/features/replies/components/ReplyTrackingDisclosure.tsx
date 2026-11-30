import { AWAITING_AFTER_DAYS, AWAITING_REPLY_LABEL, NEEDS_REPLY_LABEL } from '../constants';

export function ReplyTrackingDisclosure() {
  return (
    <p className="text-xs text-ink-muted">
      While MailFlowAI is open it checks mail that changed since its last check and adds two labels to your Gmail messages:{' '}
      <code className="whitespace-nowrap">{NEEDS_REPLY_LABEL}</code> when someone wrote to you directly and you have not answered, and{' '}
      <code className="whitespace-nowrap">{AWAITING_REPLY_LABEL}</code> when your last message to real people got no answer for {AWAITING_AFTER_DAYS} days. It removes
      them when the conversation moves on. The labels are visible in Gmail on every device. It looks at message headers and
      Gmail&apos;s own categories only: no AI is used, nothing is sent to a model, and it never sends, forwards or deletes mail.
      Turning it off keeps the labels you already have.
    </p>
  );
}
