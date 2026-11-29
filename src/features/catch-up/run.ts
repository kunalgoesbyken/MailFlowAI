import { toast } from 'sonner';
import { showUndoToast } from '@/features/bulk/undo';
import { useLabelsStore } from '@/features/labels/store';
import { getAccount } from '@/features/flow/account';
import { getCapabilities } from '@/features/flow/mail-service';
import type { DraftVoice } from '@/features/rules/draft';
import { runAutomations } from '@/features/rules/schedule';
import type { PassOutcome } from '@/features/replies/pass';
import { runReplyPass } from '@/features/replies/pass';
import { useReplyTrackingStore } from '@/features/replies/store';
import { toastError } from '@/lib/error-message';
import { formatCount } from '@/lib/format';
import { supportsReplyTracking } from '@/services/mail/capabilities';

type CatchUpOptions = { voice: DraftVoice; announceEmpty: boolean };

let queue: Promise<void> = Promise.resolve();

const describe = ({ needs, awaiting, cleared }: PassOutcome): string => {
  const parts = [
    needs > 0 ? `${formatCount(needs)} Needs reply` : null,
    awaiting > 0 ? `${formatCount(awaiting)} Awaiting reply` : null,
    cleared > 0 ? `${formatCount(cleared)} cleared` : null,
  ].filter((part): part is string => part !== null);
  return `Gmail labels updated: ${parts.join(', ')}`;
};

const announce = (outcome: PassOutcome, announceEmpty: boolean): void => {
  if (outcome.revert) showUndoToast(describe(outcome), outcome.revert);
  else if (announceEmpty) toast.success('Reply labels are up to date');
};

const trackReplies = async (account: string, announceEmpty: boolean): Promise<void> => {
  const tracking = useReplyTrackingStore.getState();
  if (tracking.mode !== 'on' || !supportsReplyTracking(getCapabilities())) return;

  const startedAt = Date.now();
  try {
    const outcome = await runReplyPass(account, tracking.checkpoint, startedAt);
    if (getAccount() !== account) return;
    const store = useReplyTrackingStore.getState();
    if (outcome.complete) store.setCheckpoint(startedAt);
    store.bumpRevision();
    if (outcome.revert) void useLabelsStore.getState().load();
    announce(outcome, announceEmpty);
  } catch (error) {
    toastError(error, 'Could not update reply labels');
  }
};

const perform = async ({ voice, announceEmpty }: CatchUpOptions): Promise<void> => {
  const account = getAccount();
  if (!account) return;
  await runAutomations(voice).catch((error: unknown) => {
    console.error('Automations run failed', error instanceof Error ? error.message : 'unknown');
  });
  await trackReplies(account, announceEmpty);
};

export const catchUp = (options: CatchUpOptions): Promise<void> => {
  const next = queue.then(() => perform(options));
  queue = next.catch(() => undefined);
  return next;
};
