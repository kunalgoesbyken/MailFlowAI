'use client';

import { useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Loader2, AlertTriangle } from 'lucide-react';
import { exchangeCodeForToken } from '@/services/gmail/oauth';
import { consumeOAuthState, getOAuthConfig, type OAuthStateCheck } from '@/services/auth';
import { completeSignIn } from '@/features/accounts/vault';
import { useAppStore } from '@/store';
import { createAuthError, logError } from '@/lib/errors';
import { APP_PATH } from '@/lib/routes';
import { Button } from '@/components/ui/button';

const REDIRECT_DELAY_MS = 500;
const EXCHANGE_FAILED = 'Failed to exchange authorization code for tokens.';

type CallbackError = { code: string; message: string; showCode: boolean };

type CallbackStatus = { kind: 'loading' } | { kind: 'success' } | { kind: 'error'; error: CallbackError };

const STATE_ERRORS: Record<Exclude<OAuthStateCheck, 'valid'>, CallbackError> = {
  missing: { code: 'invalid_state', message: 'OAuth state mismatch. Please try signing in again.', showCode: true },
  expired: { code: 'expired_state', message: 'Authorization session expired. Please try signing in again.', showCode: true },
  mismatch: { code: 'state_mismatch', message: 'Security verification failed. Please try signing in again.', showCode: true },
};

const readCallbackError = (params: URLSearchParams): CallbackError | null => {
  const providerError = params.get('error');
  if (providerError) {
    return { code: providerError, message: params.get('error_description') || `OAuth error: ${providerError}`, showCode: true };
  }
  if (!params.get('code')) return { code: 'missing_code', message: 'No authorization code received from Google.', showCode: false };
  const state = consumeOAuthState(params.get('state'));
  if (state !== 'valid') return STATE_ERRORS[state];
  if (!getOAuthConfig().clientId) {
    return { code: 'config_error', message: 'OAuth configuration is missing. Please check your environment variables.', showCode: true };
  }
  return null;
};

function StatusScreen({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 dark:bg-neutral-950">
      <div role="status" className="flex flex-col items-center gap-4 text-center text-lg text-neutral-600 dark:text-neutral-400">
        {children}
      </div>
    </main>
  );
}

function Pending() {
  return (
    <StatusScreen>
      <Loader2 aria-hidden className="h-10 w-10 animate-spin" />
      <p>Completing sign in...</p>
    </StatusScreen>
  );
}

function FailedSignIn({ error, onHome, onRetry }: { error: CallbackError; onHome: () => void; onRetry: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 dark:bg-neutral-950">
      <div role="alert" className="w-full max-w-md rounded-lg bg-surface-raised p-8">
        <div className="mb-4 flex items-center gap-3">
          <AlertTriangle aria-hidden className="h-6 w-6 shrink-0 text-error-ink" />
          <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">Sign in failed</h1>
        </div>
        <p className="mb-2 text-neutral-600 dark:text-neutral-400">{error.message}</p>
        {error.showCode && <p className="text-sm text-neutral-500">Error code: {error.code}</p>}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button className="flex-1" onClick={onHome}>
            Go to Home
          </Button>
          <Button variant="outline" className="flex-1" onClick={onRetry}>
            Try Again
          </Button>
        </div>
      </div>
    </main>
  );
}

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<CallbackStatus>({ kind: 'loading' });
  const handled = useRef(false);
  const setIsAuthenticated = useAppStore((state) => state.setIsAuthenticated);
  const setAccessToken = useAppStore((state) => state.setAccessToken);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const fail = (error: CallbackError) => setStatus({ kind: 'error', error });

    const complete = async () => {
      const error = readCallbackError(searchParams);
      if (error) return fail(error);
      try {
        const tokens = await exchangeCodeForToken(searchParams.get('code') ?? '', getOAuthConfig().redirectUri);
        await completeSignIn(tokens);
        setAccessToken(tokens.access_token);
        setIsAuthenticated(true);
        setStatus({ kind: 'success' });
        setTimeout(() => router.replace(APP_PATH), REDIRECT_DELAY_MS);
      } catch (err) {
        const message = err instanceof Error ? err.message : EXCHANGE_FAILED;
        logError(createAuthError({ userMessage: message, originalError: err instanceof Error ? err : undefined }));
        fail({ code: 'exchange_failed', message, showCode: false });
      }
    };

    void complete();
  }, [searchParams, router, setIsAuthenticated, setAccessToken]);

  if (status.kind === 'loading') return <Pending />;

  if (status.kind === 'error') {
    return (
      <FailedSignIn
        error={status.error}
        onHome={() => router.replace(APP_PATH)}
        onRetry={() => {
          sessionStorage.clear();
          router.replace(APP_PATH);
        }}
      />
    );
  }

  return (
    <StatusScreen>
      <CheckCircle2 aria-hidden className="h-10 w-10 text-success" />
      <p>Signed in successfully</p>
    </StatusScreen>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<Pending />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
