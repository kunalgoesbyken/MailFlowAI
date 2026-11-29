import { useAppStore } from '@/store';
import { LoadingScreen } from '@/components/LoadingScreen';
import { ErrorScreen } from '@/components/ErrorScreen';
import { ContinueScreen } from '@/features/auth/ContinueScreen';
import { SignInScreen } from '@/features/auth/SignInScreen';
import { useBootstrapAuth } from '@/features/auth/useBootstrapAuth';
import { useInsightsCommands } from '@/features/insights/useInsightsCommands';
import { useInboxCache } from '@/features/offline/useInboxCache';
import { AppShell } from '@/features/shell/AppShell';

export default function App() {
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const bootstrap = useBootstrapAuth();
  useInboxCache();
  useInsightsCommands();

  if (!isAuthenticated && bootstrap.status === 'initializing') return <LoadingScreen />;
  if (!isAuthenticated && bootstrap.status === 'failed') return <ErrorScreen error={bootstrap.error.message} onRetry={bootstrap.retry} />;
  if (!isAuthenticated && bootstrap.status === 'continue') return <ContinueScreen address={bootstrap.address} onContinued={bootstrap.retry} />;
  if (!isAuthenticated) return <SignInScreen />;
  return <AppShell />;
}
