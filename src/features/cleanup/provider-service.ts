import { createAiRun } from '@/lib/ai-client';
import { chunk } from '@/lib/chunk';
import { runPool } from '@/lib/pool';
import { UserFacingError } from '@/lib/errors';
import { SECOND_MS } from '@/lib/time';
import { isDemoMode } from '@/features/demo/is-demo';
import { callAi } from '@/features/local-ai/task';
import { getMailProvider } from '@/features/flow/mail-service';
import type { LabelStore, MailReader } from '@/services/mail/ports';
import { SYSTEM_LABEL } from '@/services/mail/system-labels';
import type { Scope } from '@/services/mail/types';
import { COLD_LABEL_NAME } from './actions';
import { parseRecipientKeys, parseScannedMessage } from './parse-message';
import { COLD_AI_LIMITS } from './limits';
import type { CleanupService } from './service';
import { coldTask } from './cold-local';
import type { ColdVerdict, ScannedMessage } from './types';
import { parseSafeUnsubscribeUrl } from './safe-url';
import { ONE_CLICK_VALUE } from './unsubscribe';

const FETCH_CONCURRENCY = 8;
const LIST_PAGE_SIZE = 500;
const INBOX: Scope = { kind: 'system', label: SYSTEM_LABEL.inbox };
const SENT: Scope = { kind: 'system', label: SYSTEM_LABEL.sent };
const UNSUBSCRIBE_TIMEOUT_MS = 8 * SECOND_MS;
const SENDER_UNREACHABLE = 'Could not reach the sender. Try again.';

const listIds = async (reader: MailReader, scope: Scope, limit: number, signal?: AbortSignal): Promise<string[]> => {
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await reader.listIds(scope, { limit: LIST_PAGE_SIZE, cursor }, signal);
    ids.push(...page.items);
    cursor = page.cursor ?? undefined;
  } while (cursor && ids.length < limit && !signal?.aborted);
  return ids.slice(0, limit);
};

const findColdLabelId = async (labels: LabelStore): Promise<string | null> => {
  try {
    return (await labels.list()).find((label) => label.name === COLD_LABEL_NAME)?.id ?? null;
  } catch {
    return null;
  }
};

export const createProviderCleanupService = (): CleanupService => ({
  async scanInbox(limit, { signal, onProgress }) {
    const { reader, labels } = await getMailProvider();
    const ids = await listIds(reader, INBOX, limit, signal);
    const progress = { done: 0, total: ids.length, failed: 0 };
    const messages: ScannedMessage[] = [];
    onProgress({ ...progress });

    await runPool(
      ids,
      FETCH_CONCURRENCY,
      async (id) => {
        try {
          messages.push(parseScannedMessage(await reader.meta(id, signal)));
        } catch {
          if (!signal.aborted) progress.failed += 1;
        }
        progress.done += 1;
        onProgress({ ...progress });
      },
      signal
    );

    return { messages, failed: progress.failed, coldLabelId: await findColdLabelId(labels) };
  },

  async loadKnownCorrespondents(limit, signal) {
    const { reader } = await getMailProvider();
    const ids = await listIds(reader, SENT, limit, signal);
    const known = new Set<string>();

    await runPool(
      ids,
      FETCH_CONCURRENCY,
      async (id) => {
        try {
          for (const address of parseRecipientKeys(await reader.meta(id, signal))) {
            known.add(address);
          }
        } catch {
          return;
        }
      },
      signal
    );

    return known;
  },

  async changeLabels(ids, change) {
    const { writer } = await getMailProvider();
    return writer.modify(ids, change);
  },

  async ensureColdLabel() {
    const { labels } = await getMailProvider();
    return (await findColdLabelId(labels)) ?? labels.ensure(COLD_LABEL_NAME);
  },

  async unsubscribeOneClick(url) {
    if (isDemoMode()) return;
    const target = parseSafeUnsubscribeUrl(url);
    try {
      await fetch(target, {
        method: 'POST',
        mode: 'no-cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: ONE_CLICK_VALUE,
        signal: AbortSignal.timeout(UNSUBSCRIBE_TIMEOUT_MS),
      });
    } catch {
      throw new UserFacingError(SENDER_UNREACHABLE);
    }
  },

  async classifyCold(items) {
    const verdicts: ColdVerdict[] = [];
    const run = createAiRun();
    for (const batch of chunk(items, COLD_AI_LIMITS.batchSize)) {
      const response = await callAi(coldTask, { items: batch }, { run });
      verdicts.push(...response.verdicts);
    }
    return verdicts;
  },
});
