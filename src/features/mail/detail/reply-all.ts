import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { clearComposeAttachments } from '@/features/attachments/compose-store';
import { findEmail } from '@/features/flow/selection';
import { replyAddress } from '@/features/voice/thread';
import { buildReplyCompose } from '../compose/reply-compose';

const JOINER = ', ';

const keyOf = (address: string): string => address.toLowerCase();

export const replyAllCc = (email: Email, userEmail: string | undefined): string => {
  const excluded = new Set(replyAddress(email, userEmail).split(JOINER).map(keyOf));
  if (userEmail) excluded.add(keyOf(userEmail));
  const others: string[] = [];
  for (const { email: address } of [...email.to, ...(email.cc ?? [])]) {
    if (excluded.has(keyOf(address))) continue;
    excluded.add(keyOf(address));
    others.push(address);
  }
  return others.join(JOINER);
};

export const startReplyAll = (emailId: string): void => {
  const email = findEmail(emailId);
  if (!email) return;
  const { user, openCompose } = useAppStore.getState();
  clearComposeAttachments();
  openCompose({
    ...buildReplyCompose(email, { to: replyAddress(email, user?.emailAddress) }),
    cc: replyAllCc(email, user?.emailAddress),
  });
};
