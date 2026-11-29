import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '@/store';
import { createGmailService } from '@/services/gmail';
import { getStoredAccessToken, isAuthenticated as hasValidToken, setTokenTimestamp } from '@/services/auth';
import { createAuthError, logError } from '@/lib/errors';
import { refreshFolder } from '@/features/mail/mailbox';

type BootstrapState = { status: 'loading' } | { status: 'ready' } | { status: 'failed'; error: Error };

const LOADING: BootstrapState = { status: 'loading' };
const READY: BootstrapState = { status: 'ready' };

const clearSession = (): void => {
  const store = useAppStore.getState();
  store.setIsAuthenticated(false);
  store.setUser(null);
  store.setAccessToken(null);
};

const readValidToken = (): string | null => {
  const token = getStoredAccessToken();
  if (hasValidToken() && token) return token;
  if (useAppStore.getState().isAuthenticated) clearSession();
  return null;
};

const loadProfile = async (token: string): Promise<BootstrapState> => {
  try {
    const profile = await createGmailService(token).getUserProfile();
    useAppStore.getState().setUser({ emailAddress: profile.emailAddress });
    return READY;
  } catch (error) {
    const cause = error instanceof Error ? error : new Error('Failed to fetch user profile');
    logError(createAuthError({ userMessage: 'Failed to fetch user profile.', technicalMessage: cause.message, originalError: cause }));
    clearSession();
    return { status: 'failed', error: cause };
  }
};

const bootstrap = async (): Promise<BootstrapState> => {
  const token = readValidToken();
  if (!token) return READY;

  const store = useAppStore.getState();
  store.setAccessToken(token);
  setTokenTimestamp();

  if (store.user) store.setIsAuthenticated(true);
  else {
    const profile = await loadProfile(token);
    if (profile.status === 'failed') return profile;
  }

  if (store.emails.inbox.length === 0) await refreshFolder('inbox');
  return READY;
};

export function useBootstrapSession(): { state: BootstrapState; retry: () => void } {
  const [state, setState] = useState<BootstrapState>(LOADING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void bootstrap().then((result) => {
      if (!cancelled) setState(result);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setState(LOADING);
    setAttempt((count) => count + 1);
  }, []);

  return { state, retry };
}
