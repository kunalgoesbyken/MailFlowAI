import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { continueSession } from '@/features/accounts/reconnect';
import { signIn } from '@/features/accounts/sign-in';
import { toastError } from '@/lib/error-message';
import { AuthCard } from './AuthCard';

type ContinueScreenProps = { address: string; onContinued: () => void };

export function ContinueScreen({ address, onContinued }: ContinueScreenProps) {
  const [busy, setBusy] = useState(false);

  const handleContinue = async (): Promise<void> => {
    setBusy(true);
    try {
      await continueSession();
      onContinued();
    } catch (error) {
      toastError(error, 'Could not reconnect. Try again.');
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      actions={
        <>
          <Button loading={busy} onClick={() => void handleContinue()}>
            Continue as {address}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => void signIn()}>
            Use another account
          </Button>
        </>
      }
    >
      <p>Google needs a quick confirmation before your mailbox opens again. Your mail goes straight from Google to this browser.</p>
    </AuthCard>
  );
}
