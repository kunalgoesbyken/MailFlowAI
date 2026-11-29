import { useEffect } from 'react';
import { startCompose } from '@/features/mail/compose/start';
import { focusSearch } from '@/features/mail/filter/SearchInput';
import { LAUNCH_ACTION, LAUNCH_ACTION_PARAM } from '@/features/pwa/app-meta';

const LAUNCH_HANDLERS = new Map<string, () => void>([
  [LAUNCH_ACTION.compose, startCompose],
  [LAUNCH_ACTION.search, focusSearch],
]);

export function useLaunchAction(): void {
  useEffect(() => {
    const url = new URL(window.location.href);
    const action = url.searchParams.get(LAUNCH_ACTION_PARAM);
    if (action === null) return;
    url.searchParams.delete(LAUNCH_ACTION_PARAM);
    window.history.replaceState(window.history.state, '', url);
    LAUNCH_HANDLERS.get(action)?.();
  }, []);
}
