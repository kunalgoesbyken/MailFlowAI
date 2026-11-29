import { useEffect, useState } from 'react';
import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { loadThread } from '../mailbox';

export function useThread(threadId: string): { thread: Email[] | null; isLoading: boolean } {
  const activeThread = useAppStore((state) => state.activeThread);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    void loadThread(threadId).finally(() => {
      if (!cancelled) setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [threadId]);

  const isLoaded = !!activeThread?.length && activeThread[0].threadId === threadId;
  return { thread: isLoaded ? activeThread : null, isLoading };
}
