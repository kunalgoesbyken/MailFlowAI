import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Notice } from '@/components/ui/notice';
import { signIn } from '@/features/accounts/sign-in';
import { exitDemo } from '../exit';
import { isDemoMode } from '../is-demo';

const SOURCE_URL = 'https://github.com/kunalgoesbyken/MailFlowAI';

export function DemoBanner() {
  const [dismissed, setDismissed] = useState(false);
  if (!isDemoMode() || dismissed) return null;

  return (
    <Notice className="gap-x-3 py-1 text-xs md:text-sm">
      <p className="min-w-0 flex-1">
        You&apos;re in the demo. Sample mailbox, nothing is sent.{' '}
        <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 max-sm:hidden">
          Open source on GitHub
        </a>
        <span className="max-sm:hidden">. Sign in with Google to use your real inbox.</span>
      </p>
      <Button size="sm" variant="outline" className="max-sm:hidden" onClick={signIn}>
        Sign in with Google
      </Button>
      <Button variant="link" size="inline" onClick={() => void exitDemo()}>
        Exit demo
      </Button>
      <IconButton label="Dismiss demo notice" icon={X} size="sm" onClick={() => setDismissed(true)} />
    </Notice>
  );
}
