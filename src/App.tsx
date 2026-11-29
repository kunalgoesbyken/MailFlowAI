import { useAppStore } from '@/store';
import { LoadingScreen } from '@/components/LoadingScreen';
import { ErrorScreen } from '@/components/ErrorScreen';
import { useBootstrapSession } from '@/features/auth/useBootstrapSession';
import { useInsightsCommands } from '@/features/insights/useInsightsCommands';
import { useInboxCache } from '@/features/offline/useInboxCache';
import { AppShell } from '@/features/shell/AppShell';

export default function App() {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const { state, retry } = useBootstrapSession();
  useInboxCache();
  useInsightsCommands();

  if (!isAuthenticated && state.status === 'loading') return <LoadingScreen />;
  if (!isAuthenticated && state.status === 'failed') return <ErrorScreen error={state.error.message} onRetry={retry} />;
  return <AppShell />;
}
