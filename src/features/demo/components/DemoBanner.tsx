import { Button } from '@/components/ui/button';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { exitDemo } from '../is-demo';

const SOURCE_URL = 'https://github.com/kunalgoesbyken/MailFlowAI';

export function DemoBanner() {
  const { login } = useGoogleAuth();

  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
    >
      <p className="min-w-0 flex-1">
        You&apos;re in the demo. Sample mailbox, nothing is sent.{' '}
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          Open source on GitHub
        </a>
        . Sign in with Google to use your real inbox.
      </p>
      <Button size="sm" className="h-7" onClick={login}>
        Sign in with Google
      </Button>
      <button onClick={exitDemo} className="underline underline-offset-2">
        Exit demo
      </button>
    </div>
  );
}
