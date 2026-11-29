import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import type { Email } from '@/types/email';
import { cn } from '@/lib/utils';
import { useAiGate } from '@/lib/ai-credits-store';
import { VOICE_LIMITS } from '../limits';
import { DEFAULT_TONE, TONES, TONE_IDS, type ToneId } from '../tones';
import { useDraftReply } from '../useDraftReply';
import { VoiceProfileCard } from './VoiceProfileCard';

type ReplyWithAIProps = {
  thread: Email[] | null;
};

export function ReplyWithAI({ thread }: ReplyWithAIProps) {
  const [open, setOpen] = useState(false);
  const [intent, setIntent] = useState('');
  const [tone, setTone] = useState<ToneId>(DEFAULT_TONE);
  const { draft, cancel, isDrafting, error } = useDraftReply(thread);
  const aiGate = useAiGate();

  const submit = async (): Promise<void> => {
    if (await draft({ intent, tone })) setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={!thread?.length || aiGate.disabled} title={aiGate.title}>
          <Sparkles />
          Reply with AI
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" side="top" className="flex w-96 flex-col gap-3" onKeyDown={(e) => e.stopPropagation()}>
        <label className="flex flex-col gap-1 text-xs font-medium">
          What should the reply say? (optional)
          <Textarea
            value={intent}
            maxLength={VOICE_LIMITS.intentChars}
            onChange={(e) => setIntent(e.target.value)}
            placeholder="Say yes but ask for Friday"
            className="min-h-[60px] font-normal"
            disabled={isDrafting}
          />
        </label>

        <div role="group" aria-label="Tone" className="flex flex-wrap gap-1.5">
          {TONE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={tone === id}
              disabled={isDrafting}
              onClick={() => setTone(id)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs disabled:opacity-50',
                tone === id
                  ? 'border-accent-600 bg-accent-600 text-on-accent'
                  : 'border-neutral-200 hover:bg-neutral-100 dark:border-neutral-800 dark:hover:bg-neutral-800'
              )}
            >
              {TONES[id].label}
            </button>
          ))}
        </div>

        <p className="text-xs text-neutral-500">
          The draft opens in the composer. Check any [placeholders], then send it yourself.
        </p>

        <div className="flex gap-2">
          {isDrafting ? (
            <Button type="button" variant="outline" size="sm" onClick={cancel}>
              <Loader2 className="animate-spin" />
              Cancel
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={submit}>
              Draft reply
            </Button>
          )}
        </div>

        {error && (
          <p role="alert" className="text-xs text-error-ink">
            {error}
          </p>
        )}

        <VoiceProfileCard />
      </PopoverContent>
    </Popover>
  );
}
