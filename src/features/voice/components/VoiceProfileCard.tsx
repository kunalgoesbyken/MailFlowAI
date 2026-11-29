import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Spinner } from '@/components/ui/spinner';
import { useCreditGate } from '@/features/local-ai/useUsesCredits';
import { AiCost } from '@/features/assistant/AiCost';
import { formatDate } from '@/lib/format';
import type { StyleProfile } from '../schemas';
import { useStyleTraining } from '../useStyleTraining';

const summarize = (profile: StyleProfile, sampleCount: number, trainedAt: number | null): string => {
  const learned = trainedAt ? ` on ${formatDate(trainedAt)}` : '';
  const language = profile.language ? `${profile.language}, ` : '';
  return `${language}${profile.formality}, ${profile.length.replace('_', ' ')} emails. Learned from ${sampleCount} sent emails${learned}.`;
};

export function VoiceProfileCard() {
  const { profile, trainedAt, sampleCount, train, cancel, clear, isTraining, error } = useStyleTraining();
  const aiGate = useCreditGate();

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3 text-xs">
      <p className="font-medium">Your voice</p>

      {profile ? (
        <p className="text-ink-muted">{summarize(profile, sampleCount, trainedAt)}</p>
      ) : (
        <p className="text-ink-muted">
          To match how you write, your sent mail is read in this browser and a few snippets are sent to Groq to describe
          your style. Only that short description is kept in this browser. No email text is stored.
        </p>
      )}

      <div className="flex gap-2">
        {isTraining ? (
          <Button type="button" variant="outline" size="sm" onClick={cancel}>
            <Spinner />
            Cancel
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={aiGate.disabled} title={aiGate.title} onClick={() => train()}>
            {profile ? 'Retrain' : 'Learn my voice'}
            <AiCost />
          </Button>
        )}
        {profile && !isTraining && (
          <Button type="button" variant="ghost" size="sm" onClick={clear}>
            Clear
          </Button>
        )}
      </div>

      {error && (
        <Notice variant="error" className="rounded">
          {error}
        </Notice>
      )}
    </div>
  );
}
