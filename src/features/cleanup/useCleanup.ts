import { useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { BULK_ACTIONS, applyChangeLocally, invertChange, type BulkActionKind } from './actions';
import { countSenders, scoreColdEmail, type ColdScore, type ColdVerdictLevel } from './cold';
import { getCleanupService } from './service';
import { filterSenders, groupBySender, isInInbox, sortSenders } from './senders';
import { useCleanupStore } from './store';
import { resolveUnsubscribeAction } from './unsubscribe';
import type { LabelChange, ScannedMessage, SenderStats } from './types';

export const UNDO_WINDOW_MS = 10_000;
const KNOWN_CORRESPONDENT_SCAN = 300;
const MAX_AI_ITEMS = 60;

let scanController: AbortController | null = null;

export type ColdRow = {
  message: ScannedMessage;
  score: ColdScore;
  level: ColdVerdictLevel;
  aiReason?: string;
};

export type Plan = {
  title: string;
  lines: string[];
  confirmLabel: string;
  destructive?: boolean;
  run: () => Promise<void>;
};

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

export const useCleanup = () => {
  const state = useCleanupStore();
  const { patch } = state;

  const activeMessages = useMemo(() => state.messages.filter(isInInbox), [state.messages]);
  const allSenders = useMemo(() => groupBySender(activeMessages), [activeMessages]);
  const senders = useMemo(
    () => sortSenders(filterSenders(allSenders, state.filters), state.sort),
    [allSenders, state.filters, state.sort]
  );

  const coldRows = useMemo<ColdRow[]>(() => {
    if (!state.knownCorrespondents) return [];
    const context = { senderCounts: countSenders(activeMessages), knownCorrespondents: state.knownCorrespondents };
    const rows: ColdRow[] = [];
    for (const message of activeMessages) {
      if (state.coldLabelId && message.labelIds.includes(state.coldLabelId)) continue;
      const score = scoreColdEmail(message, context);
      const verdict = state.verdicts[message.id];
      const level: ColdVerdictLevel = verdict ? (verdict.cold ? 'cold' : 'clear') : score.level;
      if (level !== 'clear') rows.push({ message, score, level, aiReason: verdict?.reason });
    }
    return rows.sort((a, b) => b.score.score - a.score.score);
  }, [activeMessages, state.knownCorrespondents, state.coldLabelId, state.verdicts]);

  const applyLocally = useCallback(
    (ids: string[], change: LabelChange) =>
      patch({ messages: applyChangeLocally(useCleanupStore.getState().messages, new Set(ids), change) }),
    [patch]
  );

  const runChange = useCallback(
    async (ids: string[], change: LabelChange, past: string): Promise<void> => {
      patch({ busy: true });
      try {
        const outcome = await getCleanupService().changeLabels(ids, change);
        applyLocally(outcome.done, change);

        if (outcome.done.length > 0) {
          toast.success(`${past} ${plural(outcome.done.length, 'message')}`, {
            duration: UNDO_WINDOW_MS,
            action: {
              label: 'Undo',
              onClick: async () => {
                const undone = await getCleanupService().changeLabels(outcome.done, invertChange(change));
                applyLocally(undone.done, invertChange(change));
                if (undone.failed.length > 0) toast.error(`Could not restore ${plural(undone.failed.length, 'message')}`);
              },
            },
          });
        }
        if (outcome.failed.length > 0) toast.error(`${plural(outcome.failed.length, 'message')} could not be changed`);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Action failed');
      } finally {
        patch({ busy: false });
      }
    },
    [applyLocally, patch]
  );

  const startScan = useCallback(async () => {
    scanController?.abort();
    const controller = new AbortController();
    scanController = controller;
    patch({
      phase: 'scanning',
      progress: { done: 0, total: 0, failed: 0 },
      messages: [],
      selectedSenders: new Set(),
      selectedCold: new Set(),
      knownCorrespondents: null,
      verdicts: {},
      followUp: null,
    });

    try {
      const result = await getCleanupService().scanInbox(useCleanupStore.getState().scanLimit, {
        signal: controller.signal,
        onProgress: (progress) => patch({ progress }),
      });
      if (scanController !== controller) return;
      patch({
        phase: 'ready',
        messages: result.messages,
        failedCount: result.failed,
        coldLabelId: result.coldLabelId,
      });
      if (controller.signal.aborted) toast.info('Scan cancelled. Showing what was read so far.');
    } catch (error) {
      if (scanController !== controller) return;
      patch({ phase: 'idle' });
      toast.error(error instanceof Error ? error.message : 'Scan failed');
    }
  }, [patch]);

  const cancelScan = useCallback(() => scanController?.abort(), []);

  const toggleSender = useCallback(
    (email: string) => {
      const next = new Set(useCleanupStore.getState().selectedSenders);
      if (!next.delete(email)) next.add(email);
      patch({ selectedSenders: next });
    },
    [patch]
  );

  const setSelectedSenders = useCallback((emails: string[]) => patch({ selectedSenders: new Set(emails) }), [patch]);

  const sendersByEmail = useMemo(() => new Map(allSenders.map((sender) => [sender.email, sender])), [allSenders]);

  const selectedSenderStats = useMemo(
    () =>
      [...state.selectedSenders]
        .map((email) => sendersByEmail.get(email))
        .filter((sender): sender is SenderStats => sender !== undefined),
    [state.selectedSenders, sendersByEmail]
  );

  const idsForSenders = useCallback(
    (emails: string[], kind: BulkActionKind): string[] => {
      const wanted = new Set(emails);
      return activeMessages
        .filter((message) => wanted.has(message.senderEmail) && BULK_ACTIONS[kind].applies(message))
        .map((message) => message.id);
    },
    [activeMessages]
  );

  const planSenderAction = useCallback(
    (kind: BulkActionKind, emails: string[]): Plan | null => {
      const ids = idsForSenders(emails, kind);
      if (ids.length === 0) {
        toast.info('Nothing to change for that selection');
        return null;
      }
      const action = BULK_ACTIONS[kind];
      return {
        title: `${action.verb} ${plural(ids.length, 'message')}?`,
        lines: [
          `${plural(ids.length, 'message')} from ${plural(emails.length, 'sender')} in the scanned range.`,
          kind === 'trash' ? 'Messages go to Trash, not permanent delete.' : 'You can undo for a few seconds afterwards.',
        ],
        confirmLabel: action.verb,
        destructive: kind === 'trash',
        run: async () => {
          await runChange(ids, action.change, action.past);
          if (kind !== 'markRead') patch({ selectedSenders: new Set() });
        },
      };
    },
    [idsForSenders, patch, runChange]
  );

  const unsubscribeOne = useCallback(
    async (sender: SenderStats): Promise<boolean> => {
      const action = resolveUnsubscribeAction(sender.unsubscribe);
      if (!action) return false;

      if (action.kind === 'page') {
        window.open(action.url, '_blank', 'noopener,noreferrer');
        return false;
      }

      if (action.kind === 'mailto') {
        useAppStore.getState().setCompose({
          isOpen: true,
          to: action.target.to,
          subject: action.target.subject,
          body: action.target.body,
          cc: '',
          isSending: false,
          isAIComposed: false,
        });
        toast.info('Review the unsubscribe email and send it');
        return false;
      }

      const result = await getCleanupService().unsubscribeOneClick(action.url);
      if (!result.ok) throw new Error(`${sender.name || sender.email} refused the request (status ${result.status})`);
      patch({ unsubscribed: new Set(useCleanupStore.getState().unsubscribed).add(sender.email) });
      return true;
    },
    [patch]
  );

  const unsubscribeWithFollowUp = useCallback(
    async (sender: SenderStats): Promise<void> => {
      patch({ busy: true });
      try {
        if (await unsubscribeOne(sender)) {
          toast.success(`Unsubscribed from ${sender.name || sender.email}`);
          patch({ followUp: { email: sender.email, name: sender.name || sender.email } });
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unsubscribe failed');
      } finally {
        patch({ busy: false });
      }
    },
    [patch, unsubscribeOne]
  );

  const planBulkUnsubscribe = useCallback((): Plan | null => {
    const oneClick = selectedSenderStats.filter((sender) => resolveUnsubscribeAction(sender.unsubscribe)?.kind === 'one-click');
    const manual = selectedSenderStats.length - oneClick.length;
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
      run: async () => {
        patch({ busy: true });
        let succeeded = 0;
        const failed: string[] = [];
        for (const sender of oneClick) {
          try {
            if (await unsubscribeOne(sender)) succeeded += 1;
          } catch {
            failed.push(sender.name || sender.email);
          }
        }
        patch({ busy: false });
        if (succeeded > 0) toast.success(`Unsubscribed from ${plural(succeeded, 'sender')}`);
        if (failed.length > 0) toast.error(`Failed for ${failed.join(', ')}`);
      },
    };
  }, [patch, selectedSenderStats, unsubscribeOne]);

  const analyzeCold = useCallback(async () => {
    patch({ busy: true });
    try {
      const controller = new AbortController();
      const known = await getCleanupService().loadKnownCorrespondents(KNOWN_CORRESPONDENT_SCAN, controller.signal);
      patch({ knownCorrespondents: known });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not read your sent mail');
    } finally {
      patch({ busy: false });
    }
  }, [patch]);

  const askAiAboutBorderline = useCallback(async () => {
    const pending = coldRows.filter((row) => row.level === 'borderline').slice(0, MAX_AI_ITEMS);
    if (pending.length === 0) return;
    patch({ busy: true });
    try {
      const sent = new Set(pending.map((row) => row.message.id));
      const verdicts = await getCleanupService().classifyCold(
        pending.map(({ message }) => ({
          id: message.id,
          from: `${message.senderName} <${message.senderEmail}>`,
          subject: message.subject,
          snippet: message.snippet,
        }))
      );
      const merged = { ...useCleanupStore.getState().verdicts };
      for (const verdict of verdicts) if (sent.has(verdict.id)) merged[verdict.id] = verdict;
      patch({ verdicts: merged });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'AI check failed');
    } finally {
      patch({ busy: false });
    }
  }, [coldRows, patch]);

  const planColdLabel = useCallback((): Plan | null => {
    const ids = [...state.selectedCold].filter((id) => coldRows.some((row) => row.message.id === id));
    if (ids.length === 0) {
      toast.info('Select at least one email');
      return null;
    }
    const archive = state.archiveCold;
    return {
      title: `Label ${plural(ids.length, 'email')} as cold?`,
      lines: [
        `${plural(ids.length, 'email')} get the "MailFlow/Cold" label.`,
        archive ? 'They are also removed from your inbox (archived).' : 'They stay in your inbox.',
      ],
      confirmLabel: archive ? 'Label and archive' : 'Label',
      run: async () => {
        try {
          const labelId = useCleanupStore.getState().coldLabelId ?? (await getCleanupService().ensureColdLabel());
          patch({ coldLabelId: labelId, selectedCold: new Set() });
          await runChange(ids, { add: [labelId], remove: archive ? ['INBOX'] : [] }, 'Labelled');
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Could not create the label');
        }
      },
    };
  }, [coldRows, patch, runChange, state.archiveCold, state.selectedCold]);

  return {
    ...state,
    senders,
    allSenders,
    activeMessages,
    selectedSenderStats,
    coldRows,
    startScan,
    cancelScan,
    toggleSender,
    setSelectedSenders,
    planSenderAction,
    unsubscribeWithFollowUp,
    planBulkUnsubscribe,
    analyzeCold,
    askAiAboutBorderline,
    planColdLabel,
    idsForSenders,
  };
};
