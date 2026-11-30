import { useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { plural } from '@/lib/plural';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { BULK_ACTIONS, type BulkActionKind } from './actions';
import { buildColdRows, type ColdRow } from './cold';
import { analyzeCold, askAiAboutBorderline, planColdLabel } from './cold-actions';
import { runLabelChange } from './label-change';
import type { Plan } from './plan';
import { cancelScan, startScan } from './scan';
import { filterSenders, groupBySender, isInInbox, sortSenders } from './senders';
import { useCleanupStore } from './store';
import type { ScannedMessage } from './types';
import { planBulkUnsubscribe, unsubscribeWithFollowUp } from './unsubscribe-actions';

const toggled = (set: ReadonlySet<string>, value: string): Set<string> => {
  const next = new Set(set);
  if (!next.delete(value)) next.add(value);
  return next;
};

const idsFromSenders = (messages: ScannedMessage[], keys: string[], kind: BulkActionKind): string[] => {
  const wanted = new Set(keys);
  return messages
    .filter((message) => wanted.has(message.senderKey) && BULK_ACTIONS[kind].applies(message))
    .map((message) => message.id);
};

const planForSenders = (messages: ScannedMessage[], kind: BulkActionKind, keys: string[]): Plan | null => {
  const ids = idsFromSenders(messages, keys, kind);
  if (ids.length === 0) {
    toast.info('Nothing to change for that selection');
    return null;
  }
  const action = BULK_ACTIONS[kind];
  return {
    title: `${action.verb} ${plural(ids.length, 'message')}?`,
    lines: [
      `${plural(ids.length, 'message')} from ${plural(keys.length, 'sender')} in the scanned range.`,
      kind === 'trash' ? 'Messages go to Trash, not permanent delete.' : 'You can undo for a few seconds afterwards.',
    ],
    confirmLabel: action.verb,
    destructive: kind === 'trash',
    run: async () => {
      await runLabelChange(ids, action.change, action.past);
      if (kind !== 'markRead') useCleanupStore.getState().patch({ selectedSenders: new Set() });
    },
  };
};

export const useCleanup = () => {
  const state = useCleanupStore();
  const { patch } = state;
  const { categories } = useProviderCapabilities();

  const activeMessages = useMemo(() => state.messages.filter(isInInbox), [state.messages]);
  const allSenders = useMemo(() => groupBySender(activeMessages), [activeMessages]);
  const senders = useMemo(
    () => sortSenders(filterSenders(allSenders, state.filters), state.sort),
    [allSenders, state.filters, state.sort]
  );
  const sendersByKey = useMemo(() => new Map(allSenders.map((sender) => [sender.key, sender])), [allSenders]);

  const coldRows = useMemo<ColdRow[]>(
    () =>
      state.knownCorrespondents
        ? buildColdRows({
            messages: activeMessages,
            knownCorrespondents: state.knownCorrespondents,
            coldLabelId: state.coldLabelId,
            categories,
            verdicts: state.verdicts,
          })
        : [],
    [activeMessages, state.knownCorrespondents, state.coldLabelId, categories, state.verdicts]
  );

  const selectedSenderStats = useMemo(
    () => senders.filter((sender) => state.selectedSenders.has(sender.key)),
    [senders, state.selectedSenders]
  );

  const toggleSender = useCallback(
    (key: string) => patch({ selectedSenders: toggled(useCleanupStore.getState().selectedSenders, key) }),
    [patch]
  );
  const setSelectedSenders = useCallback((keys: string[]) => patch({ selectedSenders: new Set(keys) }), [patch]);
  const toggleCold = useCallback(
    (id: string) => patch({ selectedCold: toggled(useCleanupStore.getState().selectedCold, id) }),
    [patch]
  );

  const planSenderAction = useCallback(
    (kind: BulkActionKind, keys: string[]): Plan | null => planForSenders(activeMessages, kind, keys),
    [activeMessages]
  );
  const planSelectedAction = (kind: BulkActionKind): Plan | null =>
    planSenderAction(kind, selectedSenderStats.map((sender) => sender.key));

  return {
    ...state,
    senders,
    sendersByKey,
    selectedSenderStats,
    coldRows,
    startScan,
    cancelScan,
    toggleSender,
    setSelectedSenders,
    toggleCold,
    planSenderAction,
    planSelectedAction,
    unsubscribeWithFollowUp,
    planBulkUnsubscribe: () => planBulkUnsubscribe(selectedSenderStats),
    analyzeCold,
    askAiAboutBorderline: () => askAiAboutBorderline(coldRows),
    planColdLabel: () => planColdLabel(coldRows),
  };
};
