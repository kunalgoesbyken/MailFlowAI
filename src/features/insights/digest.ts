import { UserFacingError } from '@/lib/errors';
import { createSessionCache } from '@/lib/session-cache';
import { formatCount } from '@/lib/format';
import { senderLabel } from '@/lib/sender';
import { MINUTE_MS } from '@/lib/time';
import { callAi } from '@/features/local-ai/task';
import { percent, type Insights, type SenderRow } from './compute';
import { DIGEST_LIMITS, SENDER_ID_PREFIX } from './limits';
import { insightsTask } from './local';
import { digestResponseSchema, type DigestResponse, type DigestSuggestionOutput } from './schemas';
import type { DigestRequest, DigestSender, Suggestion, SuggestionKind, WeeklyDigest } from './types';

const MIN_SENDER_VOLUME = 2;
const DIGEST_CACHE_SIZE = 5;

const digestCache = createSessionCache<DigestResponse>(DIGEST_CACHE_SIZE);
const UNREADABLE_DIGEST = 'The AI sent back a digest MailFlow cannot read. Try again.';

const truncateChars = (text: string, max: number): string => Array.from(text).slice(0, max).join('');

const ADDRESS_MARK = '@';

const displayName = (sender: SenderRow): string => {
  const label = senderLabel(sender);
  return label === sender.email ? sender.email.slice(sender.email.lastIndexOf(ADDRESS_MARK) + 1) : label;
};

const digestSenders = (insights: Insights): SenderRow[] => {
  const seen = new Set<string>();
  const merged: SenderRow[] = [];
  for (const sender of [...insights.topSenders, ...insights.topNewsletters]) {
    if (seen.has(sender.email) || merged.length >= DIGEST_LIMITS.maxSenders) continue;
    seen.add(sender.email);
    merged.push(sender);
  }
  return merged;
};

const buildDigestRequest = (
  insights: Insights,
  locale: string
): { request: DigestRequest; senders: Map<string, SenderRow> } => {
  const rows = digestSenders(insights);
  const senders = new Map<string, SenderRow>();
  const payload: DigestSender[] = rows.map((row, index) => {
    const id = `${SENDER_ID_PREFIX}${index + 1}`;
    senders.set(id, row);
    return {
      id,
      name: truncateChars(displayName(row), DIGEST_LIMITS.maxSenderNameChars),
      count: row.count,
      readPercent: row.readPercent,
      newsletter: row.newsletter,
    };
  });

  const { week } = insights;
  return {
    senders,
    request: {
      locale,
      days: week.coveredDays,
      received: week.received,
      sent: week.sent,
      previousReceived: week.previousReceived,
      previousSent: week.previousSent,
      inboxUnread: Math.min(insights.inboxUnread, DIGEST_LIMITS.maxCount),
      unreadOlderThanMonth: insights.unreadOlderThanMonth,
      medianReplyMinutes:
        insights.medianReplyMs === null
          ? null
          : Math.min(Math.round(insights.medianReplyMs / MINUTE_MS), DIGEST_LIMITS.maxMinutes),
      replies: insights.replies,
      busiestHour: insights.peakHour,
      newsletterReadPercent: insights.newsletterReadPercent,
      senders: payload,
    },
  };
};

const suggestionKey = (suggestion: Suggestion): string => `${suggestion.kind}:${suggestion.senderEmail ?? ''}`;

const titleFor = (kind: SuggestionKind, name: string | null): string => {
  if (kind === 'unsubscribe') return `Unsubscribe from ${name}`;
  if (kind === 'rule') return `Create a rule for ${name}`;
  return name ? `Snooze unread mail from ${name}` : 'Snooze what can wait in your unread mail';
};

const suggestionFor = (kind: SuggestionKind, sender: SenderRow | null, reason: string): Suggestion => {
  const name = sender ? displayName(sender) : null;
  return { kind, title: titleFor(kind, name), reason, senderEmail: sender?.email ?? null, senderName: name };
};

const fallbackSuggestions = (insights: Insights): Suggestion[] => {
  const suggestions: Suggestion[] = [];
  const leastRead = [...insights.topNewsletters]
    .filter((sender) => sender.count >= MIN_SENDER_VOLUME)
    .sort((a, b) => a.readPercent - b.readPercent || b.count - a.count)[0];
  if (leastRead) {
    suggestions.push(
      suggestionFor('unsubscribe', leastRead, `You opened ${leastRead.readPercent}% of their ${formatCount(leastRead.count)} emails.`)
    );
  }

  const busiest = insights.topSenders.find((sender) => sender.email !== leastRead?.email && sender.count >= MIN_SENDER_VOLUME);
  if (busiest) {
    suggestions.push(
      suggestionFor(
        'rule',
        busiest,
        `They sent ${formatCount(busiest.count)} emails in the scan. A rule can label or archive them as they arrive while MailFlow is open.`
      )
    );
  }

  if (insights.inboxUnread > 0) {
    const oldShare = percent(insights.unreadOlderThanMonth, insights.sampledUnread) ?? 0;
    suggestions.push(
      suggestionFor(
        'snooze',
        null,
        `${formatCount(insights.inboxUnread)} unread in your inbox, ${oldShare}% of the scanned ones over a month old.`
      )
    );
  }
  return suggestions;
};

const toSuggestion = (output: DigestSuggestionOutput, senders: Map<string, SenderRow>): Suggestion | null => {
  const sender = (output.senderId && senders.get(output.senderId)) || null;
  if (output.kind !== 'snooze' && !sender) return null;
  if (output.kind === 'unsubscribe' && !sender?.newsletter) return null;
  return suggestionFor(output.kind, sender, output.reason);
};

const mergeSuggestions = (ai: Suggestion[], fallback: Suggestion[]): Suggestion[] => {
  const seen = new Set<string>();
  const merged: Suggestion[] = [];
  for (const suggestion of [...ai, ...fallback]) {
    const key = suggestionKey(suggestion);
    if (seen.has(key) || merged.length >= DIGEST_LIMITS.suggestions) continue;
    seen.add(key);
    merged.push(suggestion);
  }
  return merged;
};

const fetchDigest = async (request: DigestRequest, signal: AbortSignal): Promise<DigestResponse> => {
  const parsed = digestResponseSchema.safeParse(await callAi(insightsTask, request, { signal }));
  if (!parsed.success) throw new UserFacingError(UNREADABLE_DIGEST);
  return parsed.data;
};

export const requestDigest = async (insights: Insights, signal: AbortSignal): Promise<WeeklyDigest> => {
  const { request, senders } = buildDigestRequest(insights, navigator.language);
  const key = JSON.stringify(request);
  const response = digestCache.get(key) ?? (await fetchDigest(request, signal));
  digestCache.set(key, response);
  const ai = response.suggestions.flatMap((output) => toSuggestion(output, senders) ?? []);
  return {
    summary: response.summary,
    suggestions: mergeSuggestions(ai, fallbackSuggestions(insights)),
    generatedAt: Date.now(),
    basedOnFetchedAt: insights.asOf,
  };
};
