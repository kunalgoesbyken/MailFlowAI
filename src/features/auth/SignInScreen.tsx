import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Logo } from '@/components/Logo';
import { signIn } from '@/features/accounts/sign-in';
import { DEMO_ENTRY_PATH } from '@/features/demo/is-demo';
import { PRIVACY_PATH, TERMS_PATH } from '@/lib/routes';
import { SETUP_VARS } from './setup';
import { SetupScreen } from './SetupScreen';
import { useSetupStatus } from './useSetupStatus';

export function SignInScreen() {
  const missing = useSetupStatus();
  if (missing.some((item) => item.blocksSignIn)) return <SetupScreen missing={missing} />;
  const aiOff = missing.includes(SETUP_VARS.groqApiKey);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-canvas px-4 text-center">
      <Logo withWordmark className="text-xl" />
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-title">Sign in to your inbox</h1>
        <p className="text-sm text-ink-muted">Connect your Google account to read and sort your Gmail, or look around a sample mailbox first.</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button onClick={() => void signIn()}>Sign in with Google</Button>
        <Button asChild variant="outline">
          <a href={DEMO_ENTRY_PATH}>Try the demo</a>
        </Button>
      </div>
      <p className="max-w-sm text-xs text-ink-muted">
        Your mail goes straight from Google to this browser, never through our server. Read the <a className="underline" href={PRIVACY_PATH}>privacy policy</a> and{' '}
        <a className="underline" href={TERMS_PATH}>terms</a>.
      </p>
      {aiOff && (
        <Notice className="max-w-sm rounded-lg text-left">
          AI features are off because this server has no {SETUP_VARS.groqApiKey.env}. Signing in still works.
        </Notice>
      )}
    </main>
  );
}
