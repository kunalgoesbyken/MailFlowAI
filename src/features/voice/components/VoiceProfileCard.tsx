import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAiGate } from '@/lib/ai-credits-store';
import type { StyleProfile } from '../schemas';
import { useStyleTraining } from '../useStyleTraining';

const summarize = (profile: StyleProfile, sampleCount: number, trainedAt: number | null): string => {
  const learned = trainedAt ? ` on ${new Date(trainedAt).toLocaleDateString()}` : '';
  const language = profile.language ? `${profile.language}, ` : '';
  return `${language}${profile.formality}, ${profile.length.replace('_', ' ')} emails. Learned from ${sampleCount} sent emails${learned}.`;
};

export function VoiceProfileCard() {
  const { profile, trainedAt, sampleCount, train, cancel, clear, isTraining, error } = useStyleTraining();
  const aiGate = useAiGate();

  return (
    <div className="flex flex-col gap-2 border-t border-neutral-200 pt-3 text-xs dark:border-neutral-800">
      <p className="font-medium">Your voice</p>

      {profile ? (
        <p className="text-neutral-500">{summarize(profile, sampleCount, trainedAt)}</p>
      ) : (
        <p className="text-neutral-500">
          To match how you write, your sent mail is read in this browser and a few snippets are sent to Groq to describe
          your style. Only that short description is kept in this browser. No email text is stored.
        </p>
      )}

      <div className="flex gap-2">
        {isTraining ? (
          <Button type="button" variant="outline" size="sm" onClick={cancel}>
            <Loader2 className="animate-spin" />
            Cancel
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={() => train()}>
            {profile ? 'Retrain' : 'Learn my voice'}
          </Button>
        )}
        {profile && !isTraining && (
          <Button type="button" variant="ghost" size="sm" onClick={clear}>
            Clear
          </Button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-error-ink">
          {error}
        </p>
      )}
    </div>
  );
}
