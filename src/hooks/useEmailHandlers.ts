import { useCallback } from 'react';
import { useAppStore } from '@/store';
import { useEmails } from '@/hooks/useEmails';
import type { Email } from '@/types/email';
import { QUOTE_DIVIDER, buildReplyCompose } from '@/features/voice/reply-compose';

export function useEmailHandlers() {
  const emails = useAppStore((s) => s.emails);
  const compose = useAppStore((s) => s.compose);
  const setCompose = useAppStore((s) => s.setCompose);
  const resetCompose = useAppStore((s) => s.resetCompose);
  const setSelectedEmailId = useAppStore((s) => s.setSelectedEmailId);

  const { sendEmail, markAsRead } = useEmails();

  const handleSelectEmail = useCallback(async (email: Email) => {
    setSelectedEmailId(email.id);
    if (email.isUnread) {
      await markAsRead(email.id, true);
    }
  }, [setSelectedEmailId, markAsRead]);

  const handleCompose = useCallback(() => {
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
      setCompose(buildReplyCompose(email));
    }
  }, [emails, setCompose]);

  const handleForward = useCallback((emailId: string) => {
    const email = [...emails.inbox, ...emails.sent].find((e: Email) => e.id === emailId);
    if (email) {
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

  const handleSendEmail = useCallback(async (data: {
    to: string;
    subject: string;
    body: string;
    cc?: string;
    bcc?: string;
  }) => {
    await sendEmail({
      to: [data.to],
      subject: data.subject,
      body: data.body,
      cc: data.cc ? [data.cc] : undefined,
      bcc: data.bcc ? [data.bcc] : undefined,
    });
  }, [sendEmail]);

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
