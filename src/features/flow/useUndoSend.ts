import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { useEmails } from '@/hooks/useEmails';
import { showSendSuccess } from '@/lib/toast';
import { useFlowStore } from './flow-store';
import { setComposeAttachments } from '@/features/attachments/compose-store';
import { trackReply } from './reminders';
import { flushPendingSends, hasPendingSends, queueSend, type OutgoingEmail, type SendHandlers, type SendOptions } from './undo-send';

const restoreDraft = (email: OutgoingEmail, options: SendOptions): void => {
  setComposeAttachments(email.attachments ?? []);
  useAppStore.getState().setCompose({
    isOpen: true,
    to: email.to,
    subject: email.subject,
    body: email.body,
    cc: email.cc ?? '',
    bcc: email.bcc ?? '',
    isSending: false,
    isAIComposed: false,
  });
  const flow = useFlowStore.getState();
  flow.setRemindInDays(options.remindInDays);
  flow.requestComposeRestore();
};

export function useUndoSend() {
  const { fetchSent } = useEmails();
  const fetchSentRef = useRef(fetchSent);
  fetchSentRef.current = fetchSent;

  const queueEmail = useCallback((email: OutgoingEmail): void => {
    const flow = useFlowStore.getState();
    const options: SendOptions = { remindInDays: flow.remindInDays };
    flow.setRemindInDays(null);

    const handlers: SendHandlers = {
      onSent: (sent, sentOptions, result) => {
        showSendSuccess(sent.to);
        if (sentOptions.remindInDays) {
          trackReply({
            threadId: result.threadId,
            to: sent.to,
            subject: sent.subject,
            afterDays: sentOptions.remindInDays,
          }).catch(() => toast.error('Sent, but the reminder could not be saved in this browser'));
        }
        void fetchSentRef.current();
      },
      onUndo: (cancelled, cancelledOptions) => {
        restoreDraft(cancelled, cancelledOptions);
        toast('Send cancelled. Your message is back in the composer.');
      },
      onFailed: (failed, failedOptions, error) => {
        console.error('Failed to send email', error);
        restoreDraft(failed, failedOptions);
        toast.error('Could not send. Your message is back in the composer.');
      },
    };

    queueSend(email, options, handlers);
  }, []);

  return { queueEmail };
}

export function useSendGuards(): void {
  useEffect(() => {
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasPendingSends()) return;
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', warnBeforeUnload);
    window.addEventListener('pagehide', flushPendingSends);
    return () => {
      window.removeEventListener('beforeunload', warnBeforeUnload);
      window.removeEventListener('pagehide', flushPendingSends);
    };
  }, []);
}
