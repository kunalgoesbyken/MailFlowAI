import { useEffect, useState } from 'react';
import type { Email } from '@/types/email';
import { getMailProvider } from '@/features/flow/mail-service';
import { AWAITING_REPLY_LABEL, NEEDS_REPLY_LABEL, PASS_LIMITS } from './constants';
import { useReplyTrackingStore, type ReplyTrackingMode } from './store';

export type TrackedReplies = {
  mode: ReplyTrackingMode;
  needs: Email[];
  awaiting: Email[];
  failed: boolean;
};

type Loaded = Pick<TrackedReplies, 'needs' | 'awaiting'>;

const timeOf = (email: Email): number => new Date(email.date).getTime() || 0;

const newestPerThread = (emails: Email[]): Email[] => {
  const seen = new Set<string>();
  return [...emails]
    .sort((a, b) => timeOf(b) - timeOf(a))
    .filter((email) => !seen.has(email.threadId) && seen.add(email.threadId));
};

const loadTracked = async (): Promise<Loaded> => {
  const { reader, labels } = await getMailProvider();
  const refs = await labels.list();

  const labelled = async (name: string): Promise<Email[]> => {
    const id = refs.find((label) => label.name === name)?.id;
    if (!id) return [];
    const page = await reader.list({ kind: 'label', id }, { limit: PASS_LIMITS.listRows });
    return newestPerThread(page.items);
  };

  const [needs, awaiting] = await Promise.all([labelled(NEEDS_REPLY_LABEL), labelled(AWAITING_REPLY_LABEL)]);
  return { needs, awaiting };
};

export const useTrackedReplies = (): TrackedReplies => {
  const mode = useReplyTrackingStore((state) => state.mode);
  const revision = useReplyTrackingStore((state) => state.revision);
  const [loaded, setLoaded] = useState<Loaded>({ needs: [], awaiting: [] });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (mode !== 'on') return;
    let cancelled = false;
    loadTracked()
      .then((next) => {
        if (cancelled) return;
        setLoaded(next);
        setFailed(false);
      })
      .catch((error: unknown) => {
        console.error('Failed to load tracked replies', error instanceof Error ? error.message : 'unknown');
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, revision]);

  return { mode, ...loaded, failed };
};
