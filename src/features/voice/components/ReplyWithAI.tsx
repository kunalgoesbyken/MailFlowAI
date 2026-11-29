import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Notice } from '@/components/ui/notice';
import { Spinner } from '@/components/ui/spinner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import type { Email } from '@/types/email';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { AiCost } from '@/features/assistant/AiCost';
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
  const aiGate = useCreditGate();

  const submit = async (): Promise<void> => {
    if (await draft({ intent, tone })) setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={!thread?.length || aiGate.disabled} title={aiGate.title}>
          <Sparkles />
          Reply with AI
          <AiCost />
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
            className="min-h-15 font-normal"
            disabled={isDrafting}
          />
        </label>

        <div role="group" aria-label="Tone" className="flex flex-wrap gap-1.5">
          {TONE_IDS.map((id) => (
            <Chip key={id} pressed={tone === id} disabled={isDrafting} onClick={() => setTone(id)}>
              {TONES[id].label}
            </Chip>
          ))}
        </div>

        <p className="text-xs text-ink-muted">
          The draft opens in the composer. Check any [placeholders], then send it yourself.
        </p>

        <div className="flex gap-2">
          {isDrafting ? (
            <Button type="button" variant="outline" size="sm" onClick={cancel}>
              <Spinner />
              Cancel
            </Button>
          ) : (
            <Button type="button" size="sm" onClick={submit}>
              Draft reply
            </Button>
          )}
        </div>

        {error && (
          <Notice variant="error" className="rounded">
            {error}
          </Notice>
        )}

        <VoiceProfileCard />
      </PopoverContent>
    </Popover>
  );
}
