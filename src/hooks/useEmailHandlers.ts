import { useCallback } from 'react';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { QUOTE_DIVIDER, buildReplyCompose } from '@/features/voice/reply-compose';
import { useUndoSend } from '@/features/flow/useUndoSend';
import { findEmail } from '@/features/flow/selection';
import type { OutgoingEmail } from '@/features/flow/undo-send';
import { clearComposeAttachments, setForwardedAttachments } from '@/features/attachments/compose-store';
import { useEmails } from './useEmails';

const forwardBody = (email: Email): string =>
  `${QUOTE_DIVIDER}Forwarded message:\nFrom: ${email.from.name || email.from.email}\nSubject: ${email.subject}\n\n${email.body}`;

const handleCompose = (): void => {
  clearComposeAttachments();
  useAppStore.getState().openCompose({});
};

const handleReply = (emailId: string): void => {
  const email = findEmail(emailId);
  if (!email) return;
  clearComposeAttachments();
  useAppStore.getState().setCompose(buildReplyCompose(email));
};

const handleForward = (emailId: string): void => {
  const email = findEmail(emailId);
  if (!email) return;
  setForwardedAttachments(email);
  useAppStore.getState().openCompose({ subject: `Fwd: ${email.subject}`, body: forwardBody(email) });
};

const handleCloseCompose = (): void => {
  const { compose, setCompose } = useAppStore.getState();
  setCompose({ ...compose, isOpen: false });
};

export function useEmailHandlers() {
  const { markAsRead } = useEmails();
  const { queueEmail } = useUndoSend();

  const handleSelectEmail = useCallback(
    async (email: Email) => {
      useAppStore.getState().setSelectedEmailId(email.id);
      if (email.isUnread) await markAsRead(email.id, true);
    },
    [markAsRead]
  );

  const handleSendEmail = useCallback(async (email: OutgoingEmail) => queueEmail(email), [queueEmail]);

  return {
    handleSelectEmail,
    handleCompose,
    handleReply,
    handleForward,
    handleSendEmail,
    handleCloseCompose,
  };
}
