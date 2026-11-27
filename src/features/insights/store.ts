import { create } from 'zustand';
import { useAppStore } from '@/store';
import { getAccount } from '@/features/flow/account';
import { runPool } from '@/features/cleanup/pool';
import { describeAiError } from '@/features/voice/errors';
import { SNAPSHOT_VERSION, deleteSnapshot, readSnapshot, writeSnapshot } from './cache';
import { computeInsights } from './compute';
import { requestDigest } from './digest';
import { DEFAULT_SAMPLE_SIZE, FETCH_CONCURRENCY } from './limits';
import { toRecord } from './parse';
import { openInsightsSource } from './source';
import type { InsightsSnapshot, MessageRecord, ScanProgress } from './types';

export type InsightsStatus = 'idle' | 'loading' | 'scanning';

type InsightsState = {
  account: string | null;
  snapshot: InsightsSnapshot | null;
  status: InsightsStatus;
  progress: ScanProgress | null;
  error: string | null;
  notice: string | null;
  sampleSize: number;
  digestLoading: boolean;
  digestError: string | null;
};

const initialState = (): InsightsState => ({
  account: null,
  snapshot: null,
  status: 'idle',
  progress: null,
  error: null,
  notice: null,
  sampleSize: DEFAULT_SAMPLE_SIZE,
  digestLoading: false,
  digestError: null,
});

export const useInsightsStore = create<InsightsState>()(() => initialState());

const patch = (update: Partial<InsightsState>): void => useInsightsStore.setState(update);

const NOT_SAVED_NOTICE = 'These results could not be saved in this browser, so they last until you reload.';

let scanController: AbortController | null = null;
let digestController: AbortController | null = null;

const isCurrent = (account: string): boolean =>
  getAccount() === account && useInsightsStore.getState().account === account;

const save = async (snapshot: InsightsSnapshot): Promise<void> => {
  try {
    await writeSnapshot(snapshot);
  } catch {
    if (isCurrent(snapshot.account)) patch({ notice: NOT_SAVED_NOTICE });
  }
};

let loadTask: { account: string; promise: Promise<void> } | null = null;

const readCache = async (account: string): Promise<void> => {
  try {
    const snapshot = await readSnapshot(account);
    if (isCurrent(account) && useInsightsStore.getState().status === 'loading') patch({ snapshot, status: 'idle' });
  } catch {
    if (isCurrent(account)) patch({ status: 'idle', notice: 'Saved insights could not be read from this browser.' });
  }
};

export const loadInsights = (account: string): Promise<void> => {
  if (loadTask?.account === account) return loadTask.promise;
  scanController?.abort();
  digestController?.abort();
  patch({ ...initialState(), sampleSize: useInsightsStore.getState().sampleSize, account, status: 'loading' });
  loadTask = { account, promise: readCache(account) };
  return loadTask.promise;
};

export const setSampleSize = (sampleSize: number): void => patch({ sampleSize });

export const cancelScan = (): void => scanController?.abort();

const CANCELLED_NOTICE = 'Scan cancelled. Your previous results are unchanged.';

export const startScan = async (): Promise<void> => {
  const account = getAccount();
  if (!account) return;
  await loadInsights(account);

  scanController?.abort();
  const controller = new AbortController();
  scanController = controller;
  const { signal } = controller;
  const { sampleSize } = useInsightsStore.getState();
  const progress: ScanProgress = { phase: 'counting', done: 0, total: 0, failed: 0 };
  const owns = (): boolean => scanController === controller && isCurrent(account);
  const report = (): void => {
    if (owns()) patch({ progress: { ...progress } });
  };
  const settle = (update: Partial<InsightsState>): void => {
    if (owns()) patch({ status: 'idle', progress: null, ...update });
  };
  patch({ status: 'scanning', error: null, notice: null, progress: { ...progress } });

  try {
    const source = await openInsightsSource();
    const counts = await source.getCounts(signal);

    progress.phase = 'listing';
    progress.total = sampleSize;
    report();
    const { ids, complete } = await source.listRecentIds(sampleSize, signal, (listed) => {
      progress.done = listed;
      report();
    });

    progress.phase = 'reading';
    progress.done = 0;
    progress.total = ids.length;
    report();
    const records: MessageRecord[] = [];
    await runPool(
      ids,
      FETCH_CONCURRENCY,
      async (id) => {
        try {
          const record = toRecord(await source.getMessage(id, signal));
          if (record) records.push(record);
        } catch {
          if (!signal.aborted) progress.failed += 1;
        }
        progress.done += 1;
        report();
      },
      signal
    );

    if (signal.aborted) {
      settle({ notice: CANCELLED_NOTICE });
      return;
    }
    if (!owns()) return;
    if (ids.length > 0 && progress.failed === ids.length) throw new Error('No messages could be read from Gmail.');

    const snapshot: InsightsSnapshot = {
      version: SNAPSHOT_VERSION,
      account,
      fetchedAt: Date.now(),
      requested: sampleSize,
      complete,
      failed: progress.failed,
      counts,
      records,
      digest: useInsightsStore.getState().snapshot?.digest ?? null,
    };
    settle({ snapshot });
    await save(snapshot);
  } catch (error) {
    if (signal.aborted) settle({ notice: CANCELLED_NOTICE });
    else settle({ error: error instanceof Error ? error.message : 'Could not read your mailbox.' });
  } finally {
    if (scanController === controller) scanController = null;
  }
};

export const generateDigest = async (): Promise<void> => {
  const { snapshot } = useInsightsStore.getState();
  if (!snapshot || !isCurrent(snapshot.account)) return;

  digestController?.abort();
  const controller = new AbortController();
  digestController = controller;
  patch({ digestLoading: true, digestError: null });

  try {
    const digest = await requestDigest(computeInsights(snapshot), controller.signal);
    const latest = useInsightsStore.getState().snapshot;
    if (digestController !== controller || !latest || !isCurrent(latest.account)) return;
    const updated = { ...latest, digest };
    patch({ snapshot: updated });
    await save(updated);
  } catch (error) {
    if (digestController === controller && !controller.signal.aborted) patch({ digestError: describeAiError(error) });
  } finally {
    if (digestController === controller) {
      digestController = null;
      patch({ digestLoading: false });
    }
  }
};

useAppStore.subscribe((state, previous) => {
  const previousAccount = previous.user?.emailAddress.toLowerCase();
  if (!previousAccount || state.user?.emailAddress.toLowerCase() === previousAccount) return;
  scanController?.abort();
  digestController?.abort();
  loadTask = null;
  useInsightsStore.setState(initialState());
  if (!state.isAuthenticated) void deleteSnapshot(previousAccount).catch(() => undefined);
});
