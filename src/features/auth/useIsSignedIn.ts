import { useAppStore } from '@/store';
import { hasFreshAccessToken } from '@/services/auth';

export const useIsSignedIn = (): boolean => useAppStore((state) => state.isAuthenticated) || hasFreshAccessToken();
