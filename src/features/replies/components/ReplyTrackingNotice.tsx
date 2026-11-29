import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAppStore } from '@/store';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { useTriageStore } from '@/features/triage/store';
import { supportsReplyTracking } from '@/services/mail/capabilities';
import { useReplyTrackingStore } from '../store';
import { ReplyTrackingDisclosure } from './ReplyTrackingDisclosure';

export function ReplyTrackingNotice() {
  const mode = useReplyTrackingStore((state) => state.mode);
  const setMode = useReplyTrackingStore((state) => state.setMode);
  const hydrated = useReplyTrackingStore((state) => state.hydrated);
  const triageDecided = useTriageStore((state) => state.hydrated && state.mode !== 'unset');
  const inInbox = useAppStore((state) => state.currentView === 'inbox' && !state.search.isSearchMode && state.selectedEmailId === null);
  const supported = supportsReplyTracking(useProviderCapabilities());

  if (!hydrated || mode !== 'unset' || !triageDecided || !inInbox || !supported) return null;

  return (
    <div
      role="region"
      aria-label="Reply tracking"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-surface-muted px-4 py-1.5 text-sm"
    >
      <p className="min-w-0 flex-1 basis-56">
        <span className="font-medium">Track replies in Gmail?</span> Adds Needs reply and Awaiting reply labels. No AI is used.{' '}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="link" size="inline" className="text-accent-600">
              What it does
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80">
            <ReplyTrackingDisclosure />
          </PopoverContent>
        </Popover>
      </p>
      <div className="flex shrink-0 gap-2">
        <Button variant="outline" size="sm" onClick={() => setMode('off')}>
          No thanks
        </Button>
        <Button size="sm" onClick={() => setMode('on')}>
          Track replies
        </Button>
      </div>
    </div>
  );
}

