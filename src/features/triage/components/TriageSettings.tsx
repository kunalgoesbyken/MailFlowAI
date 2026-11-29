import { Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { LABEL_PREFIX } from '../categories';
import { useTriageStore } from '../store';

export function TriageSettings() {
  const mode = useTriageStore((state) => state.mode);
  const setMode = useTriageStore((state) => state.setMode);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Triage settings">
          <Settings2 />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex flex-col gap-2 text-sm">
        <label className="flex items-center justify-between gap-3 font-medium">
          Sort inbox with AI
          <input
            type="checkbox"
            role="switch"
            checked={mode === 'on'}
            onChange={(event) => setMode(event.target.checked ? 'on' : 'off')}
            className="h-4 w-4 accent-accent-600"
          />
        </label>
        <p className="text-xs text-neutral-500">
          When on, the inbox shows a Sort inbox button. Pressing it adds Gmail labels named{' '}
          <code>{LABEL_PREFIX}&lt;Category&gt;</code> to your messages and sends the sender, subject and a short snippet
          of unsorted emails to the AI model. Each batch of emails uses one AI credit, and nothing is sorted until you
          press the button. Turning it off keeps the labels you already have.
        </p>
      </PopoverContent>
    </Popover>
  );
}
