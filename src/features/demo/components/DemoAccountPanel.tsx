import { LogOut } from 'lucide-react';
import { useAppStore } from '@/store';
import { exitDemo } from '../exit';

export function DemoAccountPanel() {
  const userEmail = useAppStore((state) => state.user?.emailAddress);

  return (
    <div className="border-t border-neutral-200 pt-3 dark:border-neutral-800">
      {userEmail && <p className="truncate px-2 pb-2 text-xs text-neutral-500">{`Demo (${userEmail})`}</p>}
      <button
        type="button"
        onClick={() => void exitDemo()}
        className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900"
      >
        <LogOut aria-hidden className="h-4 w-4" />
        Exit demo
      </button>
    </div>
  );
}
