import { aiPost } from '@/lib/ai-client';
import { createSessionCache } from '@/lib/session-cache';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { VOICE_LIMITS } from './limits';
import { draftOutputSchema } from './schemas';
import { buildReplyCompose } from '@/features/mail/compose/reply-compose';
import { useVoiceProfile } from './store';
import { pickReply, toThreadPayload } from './thread';
import type { ToneId } from './tones';
import { useAiTask } from './useAiTask';

type DraftInput = { intent: string; tone: ToneId };

const cache = createSessionCache<string>(VOICE_LIMITS.draftCacheSize);

export const useDraftReply = (thread: Email[] | null) => {
  const user = useAppStore((state) => state.user);
  const openCompose = useAppStore((state) => state.openCompose);
  const { profile } = useVoiceProfile();

  const task = useAiTask(async (signal: AbortSignal, { intent, tone }: DraftInput): Promise<boolean> => {
    if (!thread?.length) return false;

    const request = {
      threadNewestFirst: toThreadPayload(thread, user?.emailAddress, VOICE_LIMITS.threadMessages),
      intent,
      tone,
      style: profile,
      senderName: user?.name,
    };
    const key = JSON.stringify(request);
    const draft = cache.get(key) ?? (await aiPost('/api/ai/draft', request, signal, draftOutputSchema)).draft;
    cache.set(key, draft);

    const { email, to } = pickReply(thread, user?.emailAddress);
    openCompose(buildReplyCompose(email, { to, draft, isAIComposed: true }));
    return true;
  });

  return { draft: task.run, cancel: task.cancel, isDrafting: task.isLoading, error: task.error };
};
