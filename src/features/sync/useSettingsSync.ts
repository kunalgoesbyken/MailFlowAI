import { useEffect } from 'react';
import { accountOfUser } from '@/features/flow/account';
import { useAppStore } from '@/store';
import { startSync } from './engine';
import { requestPersistentStorage } from './persist';
import './watch';

export function useSettingsSync(): void {
  const account = useAppStore((state) => (state.isAuthenticated ? accountOfUser(state.user) : null));

  useEffect(() => {
    if (!account) return;
    void requestPersistentStorage();
    return startSync(account);
  }, [account]);
}
