import { useEffect, useState } from 'react';
import { Check, LogOut, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { useAppStore } from '@/store';
import { normalizeAccount } from '@/lib/account-data';
import { signIn } from '../sign-in';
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
    toast.error(error instanceof Error ? error.message : 'That did not work', { id: toastId });
  }
};

const initialOf = (account: string): string => Array.from(account)[0]?.toLocaleUpperCase() ?? '';

const switchTo = (email: string): Promise<void> => attempt(() => switchAccount(email), `Opening ${email}`);
const signOut = (email: string): Promise<void> => attempt(() => signOutAccount(email), `Signing out of ${email}`);

export function AccountSwitcher() {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const userEmail = useAppStore((state) => state.user?.emailAddress);
  const active = useVaultStore((state) => state.active);
  const parked = useVaultStore((state) => state.parked);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    refreshVault();
  }, [userEmail]);

  useEffect(
    () =>
      registerCommands([
        ...parked.map((email) => ({
          id: `switch-account:${email}`,
          title: `Switch to ${email}`,
          group: 'Accounts',
          keywords: ['account', 'mailbox', 'profile'],
          run: () => switchTo(email),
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
      <Button variant="outline" onClick={signIn}>
        Sign in with Google
      </Button>
    );
  }

  const current = active ?? (userEmail ? normalizeAccount(userEmail) : '');
  const canAdd = hasRoomForAccount(parked.length);
  const run = (action: () => Promise<void>) => async () => {
    setBusy(true);
    await action();
    setBusy(false);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={busy}
          className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-hover disabled:opacity-50 pointer-coarse:size-11"
          aria-label={`Account: ${current}. Switch, add or sign out`}
        >
          <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-accent-600 text-sm font-medium text-on-accent">
            {initialOf(current)}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="text-xs font-normal text-neutral-500">Signed in to this tab</DropdownMenuLabel>
        <DropdownMenuItem disabled className="opacity-100 data-[disabled]:opacity-100">
          <Check className="h-4 w-4" />
          <span className="truncate">{current}</span>
        </DropdownMenuItem>
        {parked.map((email) => (
          <DropdownMenuItem key={email} onSelect={run(() => switchTo(email))}>
            <span className="w-4" />
            <span className="truncate">{email}</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        {canAdd ? (
          <DropdownMenuItem onSelect={() => void attempt(startAddAccount)}>
            <UserPlus className="h-4 w-4" />
            Add another account
          </DropdownMenuItem>
        ) : (
          <p className="px-4 py-2 text-xs text-neutral-600 dark:text-neutral-500">Up to {MAX_ACCOUNTS} accounts at a time</p>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={run(() => signOut(current))}>
          <LogOut className="h-4 w-4" />
          <span className="truncate">Sign out of {current}</span>
        </DropdownMenuItem>
        {parked.map((email) => (
          <DropdownMenuItem key={`sign-out:${email}`} onSelect={run(() => signOut(email))}>
            <LogOut className="h-4 w-4" />
            <span className="truncate">Sign out of {email}</span>
          </DropdownMenuItem>
        ))}
        {parked.length > 0 && (
          <DropdownMenuItem onSelect={() => void attempt(signOutAll)}>
            <LogOut className="h-4 w-4" />
            Sign out of all accounts
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <p className="px-4 py-2 text-xs leading-snug text-neutral-600 dark:text-neutral-500">
          Accounts stay signed in until you close this tab. Snoozes, reminders and auto-sort only run for the account
          that is open.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
