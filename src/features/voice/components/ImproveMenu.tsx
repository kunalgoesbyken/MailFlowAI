import { useState, type RefObject } from 'react';
import { PenLine, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Spinner } from '@/components/ui/spinner';
import { Input } from '@/components/ui/input';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { AiCost, AiCostNote } from '@/features/assistant/AiCost';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { VOICE_LIMITS } from '../limits';
import type { ImproveAction } from '../tones';
import { useImprove } from '../useImprove';

type ImproveMenuProps = {
  bodyRef: RefObject<HTMLTextAreaElement | null>;
  body: string;
  setBody: (body: string) => void;
};

const QUICK_ACTIONS: { action: ImproveAction; label: string }[] = [
  { action: 'shorter', label: 'Shorter' },
  { action: 'longer', label: 'Longer' },
  { action: 'fix', label: 'Fix grammar' },
];

export function ImproveMenu({ bodyRef, body, setBody }: ImproveMenuProps) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState('');
  const { improve, cancel, isImproving, error, canUndo, revert } = useImprove({ bodyRef, body, setBody });
  const aiGate = useCreditGate();

  const apply = (action: ImproveAction): void => {
    setOpen(false);
    void improve({ action, language: action === 'translate' ? language.trim() : undefined });
  };

  return (
    <>
      {isImproving ? (
        <Button type="button" variant="ghost" size="sm" onClick={cancel}>
          <Spinner />
          Cancel
        </Button>
      ) : (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <IconButton type="button" icon={PenLine} label="Improve with AI" disabled={aiGate.disabled} title={aiGate.title} />
          </PopoverTrigger>
          <PopoverContent align="start" side="top" className="flex w-64 flex-col gap-2 p-3" onKeyDown={(e) => e.stopPropagation()}>
            <p className="text-xs text-ink-muted">
              Applies to the selected text, or to your whole message. <AiCostNote>Each change uses <AiCost />.</AiCostNote>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ACTIONS.map(({ action, label }) => (
                <Button key={action} type="button" variant="outline" size="sm" onClick={() => apply(action)}>
                  {label}
                </Button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <Input
                value={language}
                maxLength={VOICE_LIMITS.languageChars}
                onChange={(e) => setLanguage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && language.trim()) apply('translate');
                }}
                placeholder="Translate to, e.g. French"
                aria-label="Language to translate to"
                className="h-8 text-xs"
              />
              <Button type="button" variant="outline" size="sm" disabled={!language.trim()} onClick={() => apply('translate')}>
                Translate
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}

      {canUndo && (
        <Button type="button" variant="ghost" size="sm" onClick={revert}>
          <Undo2 />
          Undo
        </Button>
      )}

      {error && (
        <span role="alert" title={error} className="min-w-0 truncate text-xs text-error">
          {error}
        </span>
      )}
    </>
  );
}
