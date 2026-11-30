import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useAppStore } from '@/store';
import { repliedThreadIds, splitByStructure } from './classify';
import { runTriage } from './runner';
import { selectCandidates } from './selectors';
import { createRunnerDeps, labelService } from './session';
import { useTriageStore } from './store';

type TriageRun = { run: () => void; stop: () => void; pending: number; aiPending: number };

export const useTriageRun = (): TriageRun => {
  const inbox = useAppStore((state) => state.emails.inbox);
  const sent = useAppStore((state) => state.emails.sent);
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const userEmail = useAppStore((state) => state.user?.emailAddress);
  const mode = useTriageStore((state) => state.mode);
  const hydrated = useTriageStore((state) => state.hydrated);
  const labelIndex = useTriageStore((state) => state.labelIndex);
  const attempted = useTriageStore((state) => state.attempted);
  const controller = useRef<AbortController | null>(null);

  const cancel = useCallback((): void => {
    controller.current?.abort();
    controller.current = null;
  }, []);

  const run = useCallback((): void => {
    cancel();
    const current = new AbortController();
    controller.current = current;
    void runTriage(createRunnerDeps(), current.signal).finally(() => {
      if (controller.current === current) controller.current = null;
    });
  }, [cancel]);

  const stop = useCallback((): void => {
    cancel();
    useTriageStore.getState().setProgress({ status: 'paused', message: null });
  }, [cancel]);

  useEffect(() => {
    void useTriageStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    cancel();
    labelService.reset();
    useTriageStore.getState().resetSession();
    return cancel;
  }, [userEmail, cancel]);

  const canReadLabels = isAuthenticated && hydrated && mode !== 'unset';

  useEffect(() => {
    if (!canReadLabels) return;
    labelService.load().catch((error: unknown) => {
      console.error('Triage labels failed to load:', error instanceof Error ? error.message : 'unknown');
    });
  }, [canReadLabels, userEmail]);

  const { pending, aiPending } = useMemo(() => {
    const candidates = selectCandidates(inbox, labelIndex, attempted);
    return { pending: candidates.length, aiPending: splitByStructure(candidates, repliedThreadIds(sent)).needsAi.length };
  }, [inbox, sent, labelIndex, attempted]);

  useEffect(() => {
    if (mode === 'on') return;
    cancel();
    useTriageStore.getState().setProgress({ status: 'idle', message: null });
  }, [mode, cancel]);

  return { run, stop, pending, aiPending };
};
