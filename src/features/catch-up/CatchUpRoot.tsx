import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { registerCommands } from '@/features/flow/commands';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { useReplyTrackingStore } from '@/features/replies/store';
import { useDraftVoice } from '@/features/rules/useDraftVoice';
import { supportsReplyTracking } from '@/services/mail/capabilities';
import { catchUp } from './run';

export function CatchUpRoot() {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const account = useAppStore((state) => state.user?.emailAddress);
  const inboxLoaded = useAppStore((state) => state.pagination.inbox.lastLoadedAt !== null);
  const hydrated = useReplyTrackingStore((state) => state.hydrated);
  const tracking = useReplyTrackingStore((state) => state.mode === 'on');
  const supported = supportsReplyTracking(useProviderCapabilities());
  const voice = useDraftVoice();
  const lastRun = useRef<string | null>(null);

  useEffect(() => {
    void useReplyTrackingStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !account || !inboxLoaded || !hydrated) return;
    const key = `${account}:${tracking}`;
    if (lastRun.current === key) return;
    lastRun.current = key;
    void catchUp({ voice: voice.current, announceEmpty: false });
  }, [isAuthenticated, account, inboxLoaded, hydrated, tracking, voice]);

  useEffect(
    () =>
      registerCommands([
        {
          id: 'catch-up',
          title: 'Catch up now',
          group: 'Automations',
          keywords: ['reply', 'labels', 'needs reply', 'awaiting reply', 'rules'],
          run: () => catchUp({ voice: voice.current, announceEmpty: true }),
        },
        {
          id: 'reply-tracking-toggle',
          title: 'Turn reply tracking on or off',
          group: 'Automations',
          keywords: ['needs reply', 'awaiting reply', 'labels', 'follow up'],
          isAvailable: () => supported,
          run: () => {
            const store = useReplyTrackingStore.getState();
            const enabled = store.mode !== 'on';
            store.setMode(enabled ? 'on' : 'off');
            toast.success(enabled ? 'Reply tracking is on. MailFlow adds reply labels in Gmail.' : 'Reply tracking is off');
          },
        },
      ]),
    [supported, voice]
  );

  return null;
}
