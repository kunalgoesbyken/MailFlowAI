import { useAppStore } from '@/store';
import { clearComposeAttachments, setForwardedAttachments } from '@/features/attachments/compose-store';
import { findEmail } from '@/features/flow/selection';
import { replyAddress } from '@/features/voice/thread';
import { buildForwardCompose, buildReplyCompose } from './reply-compose';

export const startCompose = (): void => {
  clearComposeAttachments();
  useAppStore.getState().openCompose();
};

export const startReply = (emailId: string): void => {
  const email = findEmail(emailId);
  if (!email) return;
  const { user, openCompose } = useAppStore.getState();
  clearComposeAttachments();
  openCompose(buildReplyCompose(email, { to: replyAddress(email, user?.emailAddress) }));
};

export const startForward = (emailId: string): void => {
  const email = findEmail(emailId);
  if (!email) return;
  setForwardedAttachments(email);
  useAppStore.getState().openCompose(buildForwardCompose(email));
};
