import { useEffect, useRef, useState } from 'react';
import { aiPost } from '@/lib/ai-client';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { VOICE_LIMITS } from './limits';
import { smartRepliesOutputSchema } from './schemas';
import { buildReplyCompose } from '@/features/mail/compose/reply-compose';
import { useVoiceProfile } from './store';
import { expectsReply, pickReply, toThreadPayload } from './thread';
import { useAiTask } from './useAiTask';

const cache = new Map<string, string[]>();

const remember = (key: string, replies: string[]): void => {
  cache.delete(key);
  cache.set(key, replies);
  for (const oldest of cache.keys()) {
    if (cache.size <= VOICE_LIMITS.smartReplyCacheSize) break;
    cache.delete(oldest);
  }
};

export const useSmartReplies = (thread: Email[] | null) => {
  const user = useAppStore((state) => state.user);
  const openCompose = useAppStore((state) => state.openCompose);
  const { profile } = useVoiceProfile();
  const [replies, setReplies] = useState<string[]>([]);

  const latest = useRef({ thread, user, profile });
  latest.current = { thread, user, profile };

  const task = useAiTask(async (signal: AbortSignal): Promise<string[]> => {
    const { thread, user, profile } = latest.current;
    if (!thread?.length) return [];
    const result = await aiPost(
      '/api/ai/smart-replies',
      {
        threadNewestFirst: toThreadPayload(thread, user?.emailAddress, VOICE_LIMITS.smartReplyMessages),
        style: profile,
      },
      signal,
      smartRepliesOutputSchema
    );
    return result.replies;
  });
  const { run, cancel } = task;

  const last = thread?.[thread.length - 1];
  const lastId = last?.id;
  const needsReply = !!last && expectsReply(last, user?.emailAddress);

  useEffect(() => {
    setReplies(needsReply && lastId ? (cache.get(lastId) ?? []) : []);
    return cancel;
  }, [lastId, needsReply, cancel]);

  const suggest = async (): Promise<void> => {
    if (!lastId) return;
    const result = await run();
    if (!result) return;
    remember(lastId, result);
    setReplies(result);
  };

  const pick = (text: string): void => {
    if (!thread?.length) return;
    const { email, to } = pickReply(thread, user?.emailAddress);
    openCompose(buildReplyCompose(email, { to, draft: text, isAIComposed: true }));
  };

  return { replies, suggest, canSuggest: needsReply && replies.length === 0, pick, isLoading: task.isLoading, error: task.error };
};
