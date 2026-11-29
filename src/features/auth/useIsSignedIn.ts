import { useAppStore } from '@/store';
import { isAuthenticated as hasStoredSession } from '@/services/auth';

export const useIsSignedIn = (): boolean => useAppStore((state) => state.isAuthenticated) || hasStoredSession();
