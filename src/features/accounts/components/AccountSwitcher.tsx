import { useEffect, useState } from 'react';
import { Check, ChevronsUpDown, LogOut, UserPlus } from 'lucide-react';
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
      <div className="border-t border-neutral-200 pt-3 dark:border-neutral-800">
        <Button variant="outline" className="w-full" onClick={signIn}>
          Sign in with Google
        </Button>
      </div>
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
    <div className="border-t border-neutral-200 pt-3 dark:border-neutral-800">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={busy}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-neutral-700 hover:bg-neutral-100 disabled:opacity-50 dark:text-neutral-300 dark:hover:bg-neutral-900"
            aria-label={`Account: ${current}. Switch, add or sign out`}
          >
            <span className="min-w-0 flex-1 truncate">{current}</span>
            {parked.length > 0 && <span className="text-xs tabular-nums text-neutral-500">+{parked.length}</span>}
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" className="w-64">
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
            <p className="px-2 py-1.5 text-xs text-neutral-500">Up to {MAX_ACCOUNTS} accounts at a time</p>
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
          <p className="px-2 py-1.5 text-xs leading-snug text-neutral-500">
            Accounts stay signed in until you close this tab. Snoozes, reminders and auto-sort only run for the account
            that is open.
          </p>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
