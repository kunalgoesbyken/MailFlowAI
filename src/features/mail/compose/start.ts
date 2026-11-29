import { useAppStore } from '@/store';
import { clearComposeAttachments, setForwardedAttachments } from '@/features/attachments/compose-store';
import { findEmail } from '@/features/flow/selection';
import { QUOTE_DIVIDER, buildReplyCompose } from '@/features/voice/reply-compose';

export const startCompose = (): void => {
  clearComposeAttachments();
  useAppStore.getState().openCompose();
};

export const startReply = (emailId: string): void => {
  const email = findEmail(emailId);
  if (!email) return;
  clearComposeAttachments();
  useAppStore.getState().openCompose(buildReplyCompose(email));
};

export const startForward = (emailId: string): void => {
  const email = findEmail(emailId);
  if (!email) return;
  setForwardedAttachments(email);
  useAppStore.getState().openCompose({
    subject: `Fwd: ${email.subject}`,
    body: `${QUOTE_DIVIDER}Forwarded message:\nFrom: ${email.from.name || email.from.email}\nSubject: ${email.subject}\n\n${email.body}`,
  });
};
