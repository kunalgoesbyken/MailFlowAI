import { aiPost } from '@/lib/ai-client';
import { getValidAccessToken } from '@/services/auth';
import { createGmailService } from '@/services/gmail';
import { fetchRecentSent } from '@/services/gmail/sent';
import { VoiceError } from './errors';
import { VOICE_LIMITS } from './limits';
import type { StyleProfile } from './schemas';
import { useVoiceProfile } from './store';
import { toStyleSamples } from './thread';
import { useAiTask } from './useAiTask';

export const useStyleTraining = () => {
  const voice = useVoiceProfile();
  const { save } = voice;

  const task = useAiTask(async (signal: AbortSignal) => {
    const gmail = createGmailService(await getValidAccessToken());
    const samples = toStyleSamples(await fetchRecentSent(gmail, VOICE_LIMITS.sentFetchCount));
    if (!samples.length) throw new VoiceError('Not enough sent mail to learn your style yet.');

    const { profile } = await aiPost<{ profile: StyleProfile }>('/api/ai/style', { samples }, signal);
    save(profile, samples.length);
  });

  return { ...voice, train: task.run, cancel: task.cancel, isTraining: task.isLoading, error: task.error };
};
