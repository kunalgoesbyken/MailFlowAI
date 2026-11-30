import { useCallback, useEffect } from 'react';
import { toast } from 'sonner';
import { plural } from '@/lib/plural';
import { useIntervalWhenVisible } from '@/lib/use-interval-when-visible';
import { useAppStore } from '@/store';
import { registerCommands } from '@/features/flow/commands';
import { RUN_INTERVAL_MS } from '../runner';
import { runAutomations, runAutomationsNow } from '../schedule';
import { useRulesStore, type RunSummary } from '../store';
import { useDraftVoice } from '../useDraftVoice';

const SYNC_DEBOUNCE_MS = 2000;

const openAutomations = (): void => useAppStore.getState().setCurrentView('automations');

const announce = (summary: RunSummary): void => {
  if (summary.emails === 0) return;
  toast(`Automations handled ${plural(summary.emails, 'email')}`, {
    action: { label: 'View', onClick: openAutomations },
  });
};

export function RulesRoot() {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const account = useAppStore((state) => state.user?.emailAddress);
  const inbox = useAppStore((state) => state.emails.inbox);
  const voice = useDraftVoice();
  const active = isAuthenticated && !!account;

  const run = useCallback(
    (start: typeof runAutomations, notify: boolean) =>
      start(voice.current)
        .then((summary) => {
          if (notify) announce(summary);
          return summary;
        })
        .catch((error: unknown) => {
          console.error('Automations run failed', error instanceof Error ? error.message : 'unknown');
          return null;
        }),
    [voice]
  );

  useEffect(() => {
    void useRulesStore.getState().load();
  }, [account]);

  useIntervalWhenVisible(() => void run(runAutomations, true), RUN_INTERVAL_MS, active);

  useEffect(() => {
    if (!active || inbox.length === 0) return;
    const timer = setTimeout(() => void run(runAutomations, true), SYNC_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [active, inbox, run]);

  useEffect(
    () =>
      registerCommands([
        {
          id: 'go-automations',
          title: 'Go to Automations',
          group: 'Go to',
          keywords: ['rules', 'filters', 'automation', 'assistant'],
          run: openAutomations,
        },
        {
          id: 'automations-run',
          title: 'Run automations now',
          group: 'Automations',
          keywords: ['rules', 'apply'],
          run: async () => {
            const summary = await run(runAutomationsNow, false);
            if (summary) toast.success(summary.emails > 0 ? `Handled ${plural(summary.emails, 'email')}` : 'Nothing new to handle');
          },
        },
        {
          id: 'automations-auto-draft',
          title: 'Turn auto-draft replies on or off',
          group: 'Automations',
          keywords: ['ai', 'reply', 'draft'],
          run: async () => {
            const store = useRulesStore.getState();
            const enabled = !store.settings?.autoDraft;
            await store.setAutoDraft(enabled);
            toast.success(enabled ? 'Auto-draft replies is on. Drafts are saved, never sent.' : 'Auto-draft replies is off');
          },
        },
      ]),
    [run]
  );

  return null;
}
