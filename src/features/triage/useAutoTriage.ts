import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useAppStore } from '@/store';
import { runTriage } from './runner';
import { selectCandidates } from './selectors';
import { createRunnerDeps, labelService } from './session';
import { useTriageStore } from './store';

export const useAutoTriage = (): { resume: () => void; stop: () => void } => {
  const inbox = useAppStore((state) => state.emails.inbox);
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const userEmail = useAppStore((state) => state.user?.emailAddress);
  const mode = useTriageStore((state) => state.mode);
  const hydrated = useTriageStore((state) => state.hydrated);
  const status = useTriageStore((state) => state.status);
  const labelIndex = useTriageStore((state) => state.labelIndex);
  const attempted = useTriageStore((state) => state.attempted);
  const controller = useRef<AbortController | null>(null);

  const cancel = useCallback((): void => {
    controller.current?.abort();
    controller.current = null;
  }, []);

  const resume = useCallback((): void => {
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

  const pending = useMemo(() => selectCandidates(inbox, labelIndex, attempted).length, [inbox, labelIndex, attempted]);

  useEffect(() => {
    if (canReadLabels && mode === 'on' && status === 'idle' && pending > 0) resume();
  }, [canReadLabels, mode, status, pending, resume]);

  useEffect(() => {
    if (mode === 'on') return;
    cancel();
    useTriageStore.getState().setProgress({ status: 'idle', message: null });
  }, [mode, cancel]);

  return { resume, stop };
};
