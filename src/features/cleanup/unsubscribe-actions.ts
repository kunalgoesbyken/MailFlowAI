import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { plural, toastError } from './feedback';
import type { Plan } from './plan';
import { cleanupService } from './service';
import { useCleanupStore } from './store';
import type { MailtoTarget, SenderStats } from './types';
import { resolveUnsubscribeAction } from './unsubscribe';

const senderLabel = (sender: SenderStats): string => sender.name || sender.email;

const composeUnsubscribeMail = (target: MailtoTarget): void => {
  useAppStore.getState().setCompose({
    isOpen: true,
    to: target.to,
    subject: target.subject,
    body: target.body,
    cc: '',
    isSending: false,
    isAIComposed: false,
  });
  toast.info('Review the unsubscribe email and send it');
};

const markUnsubscribed = (sender: SenderStats): void => {
  const { unsubscribed, patch } = useCleanupStore.getState();
  patch({ unsubscribed: new Set(unsubscribed).add(sender.key) });
};

const unsubscribeSender = async (sender: SenderStats): Promise<boolean> => {
  const action = resolveUnsubscribeAction(sender.unsubscribe);
  if (!action) return false;

  if (action.kind === 'page') {
    window.open(action.url, '_blank', 'noopener,noreferrer');
    return false;
  }

  if (action.kind === 'mailto') {
    composeUnsubscribeMail(action.target);
    return false;
  }

  const result = await cleanupService.unsubscribeOneClick(action.url);
  if (!result.ok) throw new Error(`${senderLabel(sender)} refused the request (status ${result.status})`);
  markUnsubscribed(sender);
  return true;
};

export const unsubscribeWithFollowUp = async (sender: SenderStats): Promise<void> => {
  const { patch } = useCleanupStore.getState();
  patch({ busy: true });
  try {
    if (await unsubscribeSender(sender)) {
      toast.success(`Unsubscribed from ${senderLabel(sender)}`);
      patch({ followUp: { key: sender.key, name: senderLabel(sender) } });
    }
  } catch (error) {
    toastError(error, 'Unsubscribe failed');
  } finally {
    patch({ busy: false });
  }
};

const supportsOneClick = (sender: SenderStats): boolean =>
  resolveUnsubscribeAction(sender.unsubscribe)?.kind === 'one-click';

export const planBulkUnsubscribe = (selected: SenderStats[]): Plan | null => {
  const oneClick = selected.filter(supportsOneClick);
  const manual = selected.length - oneClick.length;
  if (oneClick.length === 0) {
    toast.info('None of the selected senders support one-click unsubscribe. Use the row button for each.');
    return null;
  }
  return {
    title: `Unsubscribe from ${plural(oneClick.length, 'sender')}?`,
    lines: [
      'A one-click unsubscribe request is sent to each sender.',
      ...(manual > 0 ? [`${plural(manual, 'selected sender')} without one-click support will be skipped.`] : []),
    ],
    confirmLabel: 'Unsubscribe',
    destructive: false,
    run: async () => {
      const { patch } = useCleanupStore.getState();
      patch({ busy: true });
      let succeeded = 0;
      const failed: string[] = [];
      for (const sender of oneClick) {
        try {
          if (await unsubscribeSender(sender)) succeeded += 1;
        } catch {
          failed.push(senderLabel(sender));
        }
      }
      patch({ busy: false });
      if (succeeded > 0) toast.success(`Unsubscribed from ${plural(succeeded, 'sender')}`);
      if (failed.length > 0) toast.error(`Failed for ${failed.join(', ')}`);
    },
  };
};
