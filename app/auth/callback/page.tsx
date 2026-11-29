'use client';

import { useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { exchangeCodeForToken, tokenErrorCode } from '@/services/gmail/oauth';
import { consumeOAuthState, getOAuthConfig, type OAuthStateCheck } from '@/services/auth';
import { completeSignIn } from '@/features/accounts/vault';
import { signIn } from '@/features/accounts/sign-in';
import { AuthCard } from '@/features/auth/AuthCard';
import { describeSignInError } from '@/features/auth/sign-in-errors';
import { DEMO_ENTRY_PATH } from '@/features/demo/is-demo';
import { createAuthError, logError } from '@/lib/errors';
import { SELF_HOSTING_URL } from '@/lib/links';
import { APP_PATH } from '@/lib/routes';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

const REDIRECT_DELAY_MS = 500;
const EXCHANGE_FAILED = 'Failed to exchange authorization code for tokens.';
const EXCHANGE_FAILED_CODE = 'exchange_failed';

type CallbackStatus = { kind: 'loading' } | { kind: 'success' } | { kind: 'error'; code: string };

const STATE_ERROR_CODES: Record<Exclude<OAuthStateCheck, 'valid'>, string> = {
  missing: 'invalid_state',
  expired: 'expired_state',
  mismatch: 'state_mismatch',
};

const readCallbackError = (params: URLSearchParams): string | null => {
  const providerError = params.get('error');
  if (providerError) return providerError;
  if (!params.get('code')) return 'missing_code';
  const state = consumeOAuthState(params.get('state'));
  if (state !== 'valid') return STATE_ERROR_CODES[state];
  if (!getOAuthConfig().clientId) return 'oauth_not_configured';
  return null;
};

function StatusScreen({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <div role="status" className="flex flex-col items-center gap-4 text-center text-lg text-ink-muted">
        {children}
      </div>
    </main>
  );
}

function Pending() {
  return (
    <StatusScreen>
      <Spinner size="md" className="size-10" />
      <p>Completing sign in...</p>
    </StatusScreen>
  );
}

function FailedSignIn({ code, onRetry }: { code: string; onRetry: () => void }) {
  const { title, message, reference } = describeSignInError(code);
  return (
    <AuthCard
      alert
      title={title}
      actions={
        <>
          <Button onClick={onRetry}>Try again</Button>
          <Button asChild variant="outline">
            <a href={DEMO_ENTRY_PATH}>Try the demo</a>
          </Button>
          <Button asChild variant="ghost">
            <a href={SELF_HOSTING_URL} target="_blank" rel="noopener noreferrer">
              Run your own copy
            </a>
          </Button>
        </>
      }
    >
      <p>{message}</p>
      {reference && <p className="text-xs">Reference: {reference}</p>}
    </AuthCard>
  );
}

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<CallbackStatus>({ kind: 'loading' });
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const fail = (code: string) => setStatus({ kind: 'error', code });

    const complete = async () => {
      const error = readCallbackError(searchParams);
      if (error) return fail(error);
      try {
        const tokens = await exchangeCodeForToken(searchParams.get('code') ?? '', getOAuthConfig().redirectUri);
        await completeSignIn('gmail', tokens);
        setStatus({ kind: 'success' });
        setTimeout(() => router.replace(APP_PATH), REDIRECT_DELAY_MS);
      } catch (err) {
        logError(createAuthError({ userMessage: EXCHANGE_FAILED, originalError: err }));
        fail(tokenErrorCode(err) ?? EXCHANGE_FAILED_CODE);
      }
    };

    void complete();
  }, [searchParams, router]);

  if (status.kind === 'loading') return <Pending />;

  if (status.kind === 'error') {
    return <FailedSignIn code={status.code} onRetry={signIn} />;
  }

  return (
    <StatusScreen>
      <CheckCircle2 aria-hidden className="size-10 text-success" />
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
