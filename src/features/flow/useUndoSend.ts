import { useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { refreshFolder } from '@/features/mail/mailbox';
import { showSendSuccess } from './send-toasts';
import { useFlowStore } from './flow-store';
import { hasWaitingRestores, restoreToComposer, restoreWaitingOnClose, type RestoreOutcome } from './compose-restore';
import { getAccount } from './account';
import { rememberWrittenTo } from '@/features/correspondents/lookup';
import { settleThread } from '@/features/replies/settle';
import { trackReply } from './reminders';
import { flushPendingSends, hasPendingSends, queueSend, type OutgoingEmail, type SendHandlers, type SendOptions } from './undo-send';

const RESTORE_MESSAGES: Record<RestoreOutcome, string> = {
  restored: 'Your message is back in the composer.',
  queued: 'Your message will reopen when you close the one you are writing.',
};

const afterSend = async (sent: OutgoingEmail, threadId: string): Promise<void> => {
  const account = getAccount();
  if (!account) return;
  try {
    await rememberWrittenTo(account, [sent.to, sent.cc ?? '', sent.bcc ?? ''], Date.now());
    await settleThread(threadId);
  } catch (error) {
    console.error('Reply labels were not updated after sending', error instanceof Error ? error.message : 'unknown');
  }
};

export function useUndoSend() {
  const queueEmail = useCallback((email: OutgoingEmail): void => {
    const flow = useFlowStore.getState();
    const options: SendOptions = { remindInDays: flow.remindInDays };
    flow.setRemindInDays(null);

    const handlers: SendHandlers = {
      onSent: (sent, sentOptions, result) => {
        showSendSuccess();
        if (sentOptions.remindInDays) {
          trackReply({
            threadId: result.threadId,
            to: sent.to,
            subject: sent.subject,
            afterDays: sentOptions.remindInDays,
          }).catch(() => toast.error('Sent, but the reminder could not be saved in this browser'));
        }
        void refreshFolder('sent');
        void afterSend(sent, result.threadId);
      },
      onUndo: (cancelled, cancelledOptions) => {
        toast(`Send cancelled. ${RESTORE_MESSAGES[restoreToComposer(cancelled, cancelledOptions)]}`);
      },
      onFailed: (failed, failedOptions, error) => {
        console.error('Failed to send email', error);
        toast.error(`Could not send. ${RESTORE_MESSAGES[restoreToComposer(failed, failedOptions)]}`);
      },
    };

    queueSend(email, options, handlers);
  }, []);

  return { queueEmail };
}

export function useSendGuards(): void {
  useEffect(() => {
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasPendingSends() && !hasWaitingRestores()) return;
      event.preventDefault();
      event.returnValue = '';
    };

    const stopRestoring = restoreWaitingOnClose();
    window.addEventListener('beforeunload', warnBeforeUnload);
    window.addEventListener('pagehide', flushPendingSends);
    return () => {
      stopRestoring();
      window.removeEventListener('beforeunload', warnBeforeUnload);
      window.removeEventListener('pagehide', flushPendingSends);
    };
  }, []);
}
