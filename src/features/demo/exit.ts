import { useAppStore } from '@/store';
import { clearAccountData } from '@/lib/account-data';
import { deleteIdbDatabases } from '@/lib/idb';
import { removeLocalStorageKeys } from '@/lib/local-storage';
import { HOME_PATH } from '@/lib/routes';
import { DEMO_ACCOUNT, isDemoScoped, leaveDemo } from './is-demo';

const clearDemoData = async (): Promise<void> => {
  await clearAccountData(DEMO_ACCOUNT);
  await deleteIdbDatabases(isDemoScoped);
  removeLocalStorageKeys(isDemoScoped);
};

export const exitDemo = async (): Promise<void> => {
  useAppStore.getState().logout();
  await clearDemoData().catch((error: unknown) => console.warn('Could not remove all demo data', error));
  leaveDemo();
  window.location.assign(HOME_PATH);
};
