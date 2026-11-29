import { aiPost } from '@/lib/ai-client';
import { UserFacingError } from '@/lib/ai-error-message';
import { getMailProvider } from '@/features/flow/mail-service';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import { VOICE_LIMITS } from './limits';
import type { StyleProfile } from './schemas';
import { useVoiceProfile } from './store';
import { toStyleSamples } from './thread';
import { useAiTask } from './useAiTask';

export const useStyleTraining = () => {
  const voice = useVoiceProfile();
  const { save } = voice;

  const task = useAiTask(async (signal: AbortSignal) => {
    const { reader } = await getMailProvider();
    const { items } = await reader.list({ kind: 'system', label: SYSTEM_LABEL.sent }, { limit: VOICE_LIMITS.sentFetchCount });
    const samples = toStyleSamples(items);
    if (!samples.length) throw new UserFacingError('Not enough sent mail to learn your style yet.');

    const { profile } = await aiPost<{ profile: StyleProfile }>('/api/ai/style', { samples }, signal);
    save(profile, samples.length);
  });

  return { ...voice, train: task.run, cancel: task.cancel, isTraining: task.isLoading, error: task.error };
};
