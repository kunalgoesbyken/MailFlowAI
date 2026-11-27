import { useCallback } from 'react';
import { useAppStore } from '@/store';
import { useEmails } from '@/hooks/useEmails';
import type { Email } from '@/types/email';
import { QUOTE_DIVIDER, buildReplyCompose } from '@/features/voice/reply-compose';
import { useUndoSend } from '@/features/flow/useUndoSend';
import type { OutgoingEmail } from '@/features/flow/undo-send';
import { clearComposeAttachments, setForwardedAttachments } from '@/features/attachments/compose-store';

export function useEmailHandlers() {
  const emails = useAppStore((s) => s.emails);
  const compose = useAppStore((s) => s.compose);
  const setCompose = useAppStore((s) => s.setCompose);
  const resetCompose = useAppStore((s) => s.resetCompose);
  const setSelectedEmailId = useAppStore((s) => s.setSelectedEmailId);

  const { markAsRead } = useEmails();
  const { queueEmail } = useUndoSend();

  const handleSelectEmail = useCallback(async (email: Email) => {
    setSelectedEmailId(email.id);
    if (email.isUnread) {
      await markAsRead(email.id, true);
    }
  }, [setSelectedEmailId, markAsRead]);

  const handleCompose = useCallback(() => {
    clearComposeAttachments();
    setCompose({
      isOpen: true,
      to: '',
      subject: '',
      body: '',
      cc: '',
      isSending: false,
      isAIComposed: false,
    });
  }, [setCompose]);

  const handleReply = useCallback((emailId: string) => {
    const email = [...emails.inbox, ...emails.sent].find((e: Email) => e.id === emailId);
    if (email) {
      clearComposeAttachments();
      setCompose(buildReplyCompose(email));
    }
  }, [emails, setCompose]);

  const handleForward = useCallback((emailId: string) => {
    const email = [...emails.inbox, ...emails.sent, ...(useAppStore.getState().activeThread ?? [])].find((e: Email) => e.id === emailId);
    if (email) {
      setForwardedAttachments(email);
      setCompose({
        isOpen: true,
        subject: `Fwd: ${email.subject}`,
        body: `${QUOTE_DIVIDER}Forwarded message:\nFrom: ${email.from.name || email.from.email}\nSubject: ${email.subject}\n\n${email.body}`,
        to: '',
        cc: '',
        isSending: false,
        isAIComposed: false,
      });
    }
  }, [emails, setCompose]);

  const handleSendEmail = useCallback(async (data: OutgoingEmail) => {
    queueEmail(data);
  }, [queueEmail]);

  const handleCloseCompose = useCallback(() => {
    setCompose({ ...compose, isOpen: false });
  }, [compose, setCompose]);

  return {
    handleSelectEmail,
    handleCompose,
    handleReply,
    handleForward,
    handleSendEmail,
    handleCloseCompose,
    resetCompose,
  };
}
