import { Spinner } from '@/components/ui/spinner';

export function PanelLoading() {
  return (
    <div role="status" className="flex items-center justify-center gap-2 p-8 text-sm text-ink-muted">
      <Spinner />
      Loading
    </div>
  );
}
