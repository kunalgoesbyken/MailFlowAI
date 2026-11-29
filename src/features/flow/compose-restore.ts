import { useAppStore } from '@/store';
import { setComposeAttachments } from '@/features/attachments/compose-store';
import { useFlowStore } from './flow-store';
import type { OutgoingEmail, SendOptions } from './undo-send';

export type RestoreOutcome = 'restored' | 'queued';

type HeldDraft = { email: OutgoingEmail; options: SendOptions };

const waiting: HeldDraft[] = [];

const openInComposer = ({ email, options }: HeldDraft): void => {
  setComposeAttachments(email.attachments ?? []);
  useAppStore.getState().openCompose({
    to: email.to,
    subject: email.subject,
    body: email.body,
    cc: email.cc ?? '',
    bcc: email.bcc ?? '',
    replyTo: email.replyTo,
    ...(email.draftKey ? { draftKey: email.draftKey } : {}),
  });
  const flow = useFlowStore.getState();
  flow.setRemindInDays(options.remindInDays);
  flow.requestComposeRestore();
};

export const restoreToComposer = (email: OutgoingEmail, options: SendOptions): RestoreOutcome => {
  const draft = { email, options };
  if (useAppStore.getState().compose) {
    waiting.push(draft);
    return 'queued';
  }
  openInComposer(draft);
  return 'restored';
};

export const hasWaitingRestores = (): boolean => waiting.length > 0;

export const restoreWaitingOnClose = (): (() => void) =>
  useAppStore.subscribe((state, previous) => {
    if (!previous.compose || state.compose) return;
    const next = waiting.shift();
    if (next) openInComposer(next);
  });
