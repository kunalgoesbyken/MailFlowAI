import { aiPost } from '@/lib/ai-client';
import { chunk } from '@/lib/chunk';
import { runPool } from '@/lib/pool';
import { getValidAccessToken } from '@/services/auth';
import { isDemoMode } from '@/features/demo/is-demo';
import { BATCH_MODIFY_LIMIT, createCleanupApi, type CleanupApi } from '@/services/gmail/cleanup';
import { COLD_LABEL_NAME } from './actions';
import { RECIPIENT_HEADERS, SCAN_HEADERS, parseRecipientKeys, parseScannedMessage } from './parse-message';
import { COLD_AI_LIMITS } from './limits';
import type { CleanupService } from './service';
import type { ChangeOutcome, ColdVerdict, ScannedMessage, UnsubscribeResult } from './types';

const FETCH_CONCURRENCY = 8;
const DEMO_UNSUBSCRIBE_RESULT: UnsubscribeResult = { ok: true, status: 200 };

const openApi = async (): Promise<CleanupApi> => {
  return createCleanupApi(await getValidAccessToken());
};

const listIds = async (api: CleanupApi, labelId: string, limit: number, signal?: AbortSignal): Promise<string[]> => {
  const ids: string[] = [];
  let pageToken: string | undefined;
  do {
    const page = await api.listMessageIds(labelId, pageToken, signal);
    ids.push(...page.ids);
    pageToken = page.nextPageToken;
  } while (pageToken && ids.length < limit && !signal?.aborted);
  return ids.slice(0, limit);
};

const findColdLabelId = async (api: CleanupApi): Promise<string | null> => {
  try {
    return (await api.listLabels()).find((label) => label.name === COLD_LABEL_NAME)?.id ?? null;
  } catch {
    return null;
  }
};

export const createGmailCleanupService = (): CleanupService => ({
  async scanInbox(limit, { signal, onProgress }) {
    const api = await openApi();
    const ids = await listIds(api, 'INBOX', limit, signal);
    const progress = { done: 0, total: ids.length, failed: 0 };
    const messages: ScannedMessage[] = [];
    onProgress({ ...progress });

    await runPool(
      ids,
      FETCH_CONCURRENCY,
      async (id) => {
        try {
          messages.push(parseScannedMessage(await api.getMetadata(id, SCAN_HEADERS, signal)));
        } catch {
          if (!signal.aborted) progress.failed += 1;
        }
        progress.done += 1;
        onProgress({ ...progress });
      },
      signal
    );

    return { messages, failed: progress.failed, coldLabelId: await findColdLabelId(api) };
  },

  async loadKnownCorrespondents(limit, signal) {
    const api = await openApi();
    const ids = await listIds(api, 'SENT', limit, signal);
    const known = new Set<string>();

    await runPool(
      ids,
      FETCH_CONCURRENCY,
      async (id) => {
        try {
          for (const address of parseRecipientKeys(await api.getMetadata(id, RECIPIENT_HEADERS, signal))) {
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
    const api = await openApi();
    const outcome: ChangeOutcome = { done: [], failed: [] };

    for (const batch of chunk(ids, BATCH_MODIFY_LIMIT)) {
      try {
        await api.batchModify(batch, change.add, change.remove);
        outcome.done.push(...batch);
      } catch {
        outcome.failed.push(...batch);
      }
    }
    return outcome;
  },

  async ensureColdLabel() {
    const api = await openApi();
    return (await findColdLabelId(api)) ?? (await api.createLabel(COLD_LABEL_NAME)).id;
  },

  async unsubscribeOneClick(url) {
    if (isDemoMode()) return DEMO_UNSUBSCRIBE_RESULT;
    const response = await fetch('/api/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getValidAccessToken()}` },
      body: JSON.stringify({ url }),
    });
    const data: (UnsubscribeResult & { error?: string }) | null = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error ?? 'Unsubscribe request failed');
    return { ok: data.ok, status: data.status };
  },

  async classifyCold(items) {
    const verdicts: ColdVerdict[] = [];
    for (const batch of chunk(items, COLD_AI_LIMITS.batchSize)) {
      const response = await aiPost<{ verdicts: ColdVerdict[] }>('/api/ai/cold', { items: batch });
      verdicts.push(...response.verdicts);
    }
    return verdicts;
  },
});
