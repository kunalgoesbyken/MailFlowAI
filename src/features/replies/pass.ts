import type { Email } from '@/types/email';
import { runPool } from '@/lib/pool';
import { getMailProvider } from '@/features/flow/mail-service';
import type { MailReader } from '@/services/mail/ports';
import { applyToThreads, type ApplyOutcome } from './apply';
import { AWAITING_AFTER_MS, CLOCK_SKEW_MS, LOOKBACK_MS, PASS_LIMITS } from './constants';

export type PassOutcome = ApplyOutcome & { complete: boolean };

type PassWindows = { changedSince: number; awaitingFrom: number; awaitingTo: number };

const MS_PER_SECOND = 1000;

const seconds = (ms: number): number => Math.floor(ms / MS_PER_SECOND);

export const passWindows = (checkpoint: number | null, now: number): PassWindows => {
  const floor = now - LOOKBACK_MS;
  const changedSince = checkpoint === null ? floor : Math.max(checkpoint - CLOCK_SKEW_MS, floor);
  return { changedSince, awaitingFrom: Math.max(changedSince - AWAITING_AFTER_MS, floor), awaitingTo: now - AWAITING_AFTER_MS };
};

const changedQuery = ({ changedSince }: PassWindows): string => `after:${seconds(changedSince)}`;

const awaitingQuery = ({ awaitingFrom, awaitingTo }: PassWindows): string =>
  `in:sent after:${seconds(awaitingFrom)} before:${seconds(awaitingTo)}`;

const threadIdsOf = async (reader: MailReader, query: string): Promise<string[]> => {
  const { items } = await reader.messageRefs(query, { limit: PASS_LIMITS.refsPerQuery });
  return [...new Set(items.map((item) => item.threadId))].slice(0, PASS_LIMITS.threadsPerQuery);
};

export const runReplyPass = async (account: string, checkpoint: number | null, now: number): Promise<PassOutcome> => {
  const provider = await getMailProvider();
  const windows = passWindows(checkpoint, now);
  const threadIds = [
    ...new Set([...(await threadIdsOf(provider.reader, changedQuery(windows))), ...(await threadIdsOf(provider.reader, awaitingQuery(windows)))]),
  ];

  const threads: Email[][] = [];
  let failed = 0;
  await runPool(threadIds, PASS_LIMITS.fetchConcurrency, async (threadId) => {
    try {
      threads.push(await provider.reader.thread(threadId));
    } catch {
      failed += 1;
    }
  });

  const outcome = await applyToThreads(provider, account, threads, now);
  return { ...outcome, complete: failed === 0 };
};
