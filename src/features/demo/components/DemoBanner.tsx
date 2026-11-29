import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { signIn } from '@/features/accounts/sign-in';
import { exitDemo } from '../exit';
import { isDemoMode } from '../is-demo';

const SOURCE_URL = 'https://github.com/kunalgoesbyken/MailFlowAI';

export function DemoBanner() {
  if (!isDemoMode()) return null;

  return (
    <Notice className="flex-wrap gap-x-3 gap-y-1">
      <p className="min-w-0 flex-1">
        You&apos;re in the demo. Sample mailbox, nothing is sent.{' '}
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          Open source on GitHub
        </a>
        . Sign in with Google to use your real inbox.
      </p>
      <Button size="sm" className="h-7" onClick={signIn}>
        Sign in with Google
      </Button>
      <button type="button" onClick={() => void exitDemo()} className="underline underline-offset-2 pointer-coarse:min-h-11">
        Exit demo
      </button>
    </Notice>
  );
}
