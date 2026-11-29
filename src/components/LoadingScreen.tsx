import { Spinner } from '@/components/ui/spinner';

export function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center text-ink-muted">
      <Spinner className="mr-2" />
      Loading MailFlowAI
    </div>
  );
}
