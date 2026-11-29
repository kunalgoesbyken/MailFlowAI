import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { signIn } from '@/features/accounts/sign-in';
import { DEMO_ENTRY_PATH } from '@/features/demo/is-demo';

export function SignInScreen() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-canvas px-4 text-center">
      <Logo withWordmark className="text-xl" />
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-title">Sign in to your inbox</h1>
        <p className="text-sm text-ink-muted">Connect your Google account to read and sort your Gmail, or look around a sample mailbox first.</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button onClick={signIn}>Sign in with Google</Button>
        <Button asChild variant="outline">
          <a href={DEMO_ENTRY_PATH}>Try the demo</a>
        </Button>
      </div>
    </main>
  );
}
