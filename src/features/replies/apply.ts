import type { Email } from '@/types/email';
import { changeLabels, type Revert } from '@/features/bulk/ops';
import { COLD_LABEL_NAME } from '@/features/cleanup/actions';
import { labelService } from '@/features/triage/session';
import type { LabelStore, MailProvider } from '@/services/mail/ports';
import { planThread, type LabelEdits, type ReplyLabelIds } from './classify';
import { AWAITING_REPLY_LABEL, NEEDS_REPLY_LABEL } from './constants';

export type ApplyOutcome = { needs: number; awaiting: number; cleared: number; revert: Revert | null };

const isPresent = (id: string | null): id is string => id !== null;

const existingLabelIds = async (labels: LabelStore): Promise<ReplyLabelIds> => {
  const refs = await labels.list();
  const idOf = (name: string): string | null => refs.find((label) => label.name === name)?.id ?? null;
  return { needs: idOf(NEEDS_REPLY_LABEL), awaiting: idOf(AWAITING_REPLY_LABEL), skip: new Set([idOf(COLD_LABEL_NAME)].filter(isPresent)) };
};

const mergeEdits = (all: LabelEdits[]): LabelEdits => ({
  addNeeds: all.flatMap((edits) => edits.addNeeds),
  addAwaiting: all.flatMap((edits) => edits.addAwaiting),
  clearNeeds: all.flatMap((edits) => edits.clearNeeds),
  clearAwaiting: all.flatMap((edits) => edits.clearAwaiting),
});

const revertAll =
  (reverts: Revert[]): Revert =>
  async () => {
    for (const revert of [...reverts].reverse()) await revert();
  };

export const applyToThreads = async (
  provider: Pick<MailProvider, 'labels'>,
  account: string,
  threads: readonly (readonly Email[])[],
  now: number
): Promise<ApplyOutcome> => {
  const labels = await existingLabelIds(provider.labels);
  const edits = mergeEdits(threads.map((thread) => planThread(thread, account, now, labels)));
  const reverts: Revert[] = [];

  const change = async (emails: Email[], add: string[], remove: string[]): Promise<void> => {
    if (emails.length > 0) reverts.push(await changeLabels(emails, { add, remove }));
  };

  if (edits.addNeeds.length > 0) {
    const { added, removed } = await labelService.resolve('needs-reply');
    await change(edits.addNeeds, [added], removed);
  }
  if (labels.needs) await change(edits.clearNeeds, [], [labels.needs]);
  if (edits.addAwaiting.length > 0) {
    await change(edits.addAwaiting, [labels.awaiting ?? (await provider.labels.ensure(AWAITING_REPLY_LABEL))], []);
  }
  if (labels.awaiting) await change(edits.clearAwaiting, [], [labels.awaiting]);

  const touched = reverts.length > 0;
  return {
    needs: edits.addNeeds.length,
    awaiting: edits.addAwaiting.length,
    cleared: edits.clearNeeds.length + edits.clearAwaiting.length,
    revert: touched ? revertAll(reverts) : null,
  };
};
