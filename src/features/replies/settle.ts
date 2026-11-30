import { getAccount } from '@/features/flow/account';
import { getCapabilities, getMailProvider } from '@/features/flow/mail-service';
import { supportsReplyTracking } from '@/services/mail/capabilities';
import { applyToThreads } from './apply';
import { useReplyTrackingStore } from './store';

export const isReplyTrackingActive = (): boolean =>
  useReplyTrackingStore.getState().mode === 'on' && supportsReplyTracking(getCapabilities());

export const settleThread = async (threadId: string): Promise<void> => {
  const account = getAccount();
  if (!account || !isReplyTrackingActive()) return;
  const provider = await getMailProvider();
  const thread = await provider.reader.thread(threadId);
  await applyToThreads(provider, account, [thread], Date.now());
  useReplyTrackingStore.getState().bumpRevision();
};
