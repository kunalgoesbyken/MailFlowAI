import { useEffect, useState } from 'react';
import { Check, LogOut, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { toastError } from '@/lib/error-message';
import { senderInitial } from '@/lib/sender';
import { parseAccountKey, toAccountKey, type AccountKey } from '@/services/mail/account-key';
import { DEFAULT_PROVIDER_ID } from '@/services/mail/provider-id';
import { signIn } from '../sign-in';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { registerCommands } from '@/features/flow/commands';
import {
  MAX_ACCOUNTS,
  hasRoomForAccount,
  refreshVault,
  signOutAccount,
  signOutAll,
  startAddAccount,
  switchAccount,
  useVaultStore,
} from '../vault';

const attempt = async (action: () => void | Promise<void>, pending?: string): Promise<void> => {
  const toastId = pending ? toast.loading(pending) : undefined;
  try {
    await action();
    if (toastId !== undefined) toast.dismiss(toastId);
  } catch (error) {
    toastError(error, 'That did not work', { id: toastId });
  }
};

const addressOf = (key: AccountKey): string => parseAccountKey(key).address;

const switchTo = (key: AccountKey): Promise<void> => attempt(() => switchAccount(key), `Opening ${addressOf(key)}`);
const signOut = (key: AccountKey): Promise<void> => attempt(() => signOutAccount(key), `Signing out of ${addressOf(key)}`);

export function AccountSwitcher() {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const user = useAppStore((state) => state.user);
  const active = useVaultStore((state) => state.active);
  const parked = useVaultStore((state) => state.parked);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    refreshVault();
  }, [user]);

  useEffect(
    () =>
      registerCommands([
        ...parked.map((key) => ({
          id: `switch-account:${key}`,
          title: `Switch to ${addressOf(key)}`,
          group: 'Accounts',
          keywords: ['account', 'mailbox', 'profile'],
          run: () => switchTo(key),
        })),
        {
          id: 'add-account',
          title: 'Add another Google account',
          group: 'Accounts',
          keywords: ['account', 'sign in', 'login'],
          isAvailable: () => useAppStore.getState().isAuthenticated && hasRoomForAccount(useVaultStore.getState().parked.length),
          run: () => attempt(startAddAccount),
        },
      ]),
    [parked]
  );

  if (!isAuthenticated) {
    return (
      <Button variant="outline" onClick={() => void signIn()}>
        Sign in with Google
      </Button>
    );
  }

  const currentKey = active ?? (user ? toAccountKey(user.provider ?? DEFAULT_PROVIDER_ID, user.emailAddress) : null);
  const current = currentKey ? addressOf(currentKey) : '';
  const canAdd = hasRoomForAccount(parked.length);
  const run = (action: () => Promise<void>) => async () => {
    setBusy(true);
    await action();
    setBusy(false);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" disabled={busy} aria-label={`Account: ${current}. Switch, add or sign out`}>
          <Avatar size="sm" initial={senderInitial({ email: current })} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs font-normal text-ink-muted">Signed in to this tab</DropdownMenuLabel>
        <DropdownMenuItem disabled className="opacity-100 data-[disabled]:opacity-100">
          <Check className="size-4" />
          <span className="truncate">{current}</span>
        </DropdownMenuItem>
        {parked.map((key) => (
          <DropdownMenuItem key={key} onSelect={run(() => switchTo(key))}>
            <span className="w-4" />
            <span className="truncate">{addressOf(key)}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {canAdd ? (
          <DropdownMenuItem onSelect={() => void attempt(startAddAccount)}>
            <UserPlus className="size-4" />
            Add another account
          </DropdownMenuItem>
        ) : (
          <p className="px-4 py-2 text-xs text-ink-muted">Up to {MAX_ACCOUNTS} accounts at a time</p>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!currentKey} onSelect={currentKey ? run(() => signOut(currentKey)) : undefined}>
          <LogOut className="size-4" />
          <span className="truncate">Sign out of {current}</span>
        </DropdownMenuItem>
        {parked.map((key) => (
          <DropdownMenuItem key={`sign-out:${key}`} onSelect={run(() => signOut(key))}>
            <LogOut className="size-4" />
            <span className="truncate">Sign out of {addressOf(key)}</span>
          </DropdownMenuItem>
        ))}
        {parked.length > 0 && (
          <DropdownMenuItem onSelect={() => void attempt(signOutAll)}>
            <LogOut className="size-4" />
            Sign out of all accounts
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <p className="px-4 py-2 text-xs leading-snug text-ink-muted">
          Accounts stay signed in until you close this tab. Snoozes, reminders and auto-sort only run for the account
          that is open.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
