import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { continueSession } from '@/features/accounts/reconnect';
import { toastError } from '@/lib/error-message';
import { useReauth } from './reauth-store';

export function ReauthNotice() {
  const required = useReauth((state) => state.required);
  const [busy, setBusy] = useState(false);
  if (!required) return null;

  const handleContinue = async (): Promise<void> => {
    setBusy(true);
    try {
      await continueSession();
    } catch (error) {
      toastError(error, 'Could not reconnect. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Notice className="gap-2">
      <KeyRound className="size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">Google needs a quick confirmation to keep your mailbox in sync.</span>
      <Button size="sm" variant="outline" loading={busy} onClick={() => void handleContinue()}>
        Continue
      </Button>
    </Notice>
  );
}
