import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '@/store';
import { SessionExpiredError } from '@/lib/errors';
import { getValidAccessToken, hasStoredSession } from '@/services/auth';
import { activeProviderId, recordedActiveAccount } from '@/services/active-account';
import { isDemoMode } from '@/features/demo/is-demo';
import { sweepSignedOutAccounts } from '@/features/accounts/vault';
import { loadGoogleIdentity } from '@/services/gmail/oauth';
import { createMailProvider } from '@/services/mail/registry';
import type { ProviderId } from '@/services/mail/provider-id';
import { createAuthError, logError } from '@/lib/errors';

type RestoredSession =
  | { kind: 'signed-out' }
  | { kind: 'signed-in'; emailAddress: string; provider: ProviderId }
  | { kind: 'needs-continue'; address: string };

type BootstrapState =
  | { status: 'initializing' }
  | { status: 'ready' }
  | { status: 'continue'; address: string }
  | { status: 'failed'; error: Error };

export type BootstrapResult = BootstrapState & { retry: () => void };

const SIGNED_OUT: RestoredSession = { kind: 'signed-out' };

const restoreOnline = async (): Promise<RestoredSession> => {
  const token = await getValidAccessToken();
  const provider = activeProviderId();
  const { emailAddress } = await createMailProvider(provider, token).reader.profile();
  return { kind: 'signed-in', emailAddress, provider };
};

const restoreOffline = (): RestoredSession | null => {
  const recorded = navigator.onLine ? null : recordedActiveAccount();
  return recorded ? { kind: 'signed-in', emailAddress: recorded.address, provider: recorded.provider } : null;
};

const restoreSession = async (): Promise<RestoredSession> => {
  if (!hasStoredSession()) return SIGNED_OUT;
  try {
    return await restoreOnline();
  } catch (error) {
    const offline = restoreOffline();
    if (offline) return offline;
    const recorded = recordedActiveAccount();
    if (error instanceof SessionExpiredError && recorded) return { kind: 'needs-continue', address: recorded.address };
    throw error;
  }
};

export function useBootstrapAuth(): BootstrapResult {
  const [state, setState] = useState<BootstrapState>({ status: 'initializing' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!isDemoMode()) void loadGoogleIdentity().catch(() => undefined);

    restoreSession()
      .then((session) => {
        if (cancelled) return;
        if (session.kind === 'needs-continue') {
          setState({ status: 'continue', address: session.address });
          return;
        }
        const store = useAppStore.getState();
        if (session.kind === 'signed-in') store.setUser({ emailAddress: session.emailAddress, provider: session.provider });
        else store.logout();
        setState({ status: 'ready' });
        void sweepSignedOutAccounts();
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        const error = cause instanceof Error ? cause : new Error('Failed to restore your session');
        logError(createAuthError({ userMessage: 'Failed to restore your session.', technicalMessage: error.message, originalError: error }));
        useAppStore.getState().logout();
        setState({ status: 'failed', error });
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ status: 'initializing' });
    setAttempt((count) => count + 1);
  }, []);

  return { ...state, retry };
}
