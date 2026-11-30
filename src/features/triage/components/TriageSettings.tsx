import { Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useTriageStore } from '../store';
import { TriageDisclosure } from './TriageDisclosure';

const SORT_SWITCH_ID = 'triage-sort-inbox';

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
        <label htmlFor={SORT_SWITCH_ID} className="flex items-center justify-between gap-3 font-medium">
          Sort inbox with AI
          <Switch id={SORT_SWITCH_ID} checked={mode === 'on'} onCheckedChange={(checked) => setMode(checked ? 'on' : 'off')} />
        </label>
        <TriageDisclosure />
      </PopoverContent>
    </Popover>
  );
}
