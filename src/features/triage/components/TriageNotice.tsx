import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useTriageStore } from '../store';
import { TriageDisclosure } from './TriageDisclosure';

export function TriageNotice() {
  const setMode = useTriageStore((state) => state.setMode);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-surface-muted px-4 py-1.5 text-sm">
      <p className="min-w-0 flex-1 basis-56">
        <span className="font-medium">Sort your inbox with AI?</span> Nothing runs until you press Sort inbox.{' '}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="link" size="inline" className="text-accent-600">
              Learn more
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80">
            <TriageDisclosure />
          </PopoverContent>
        </Popover>
      </p>
      <div className="flex shrink-0 gap-2">
        <Button variant="outline" size="sm" onClick={() => setMode('off')}>
          Not now
        </Button>
        <Button size="sm" onClick={() => setMode('on')}>
          Turn on
        </Button>
      </div>
    </div>
  );
}
