import { aiRoute } from '@/lib/ai-route';
import { runObject } from '@/lib/ai-model';
import { UNTRUSTED_DATA_RULE, toPromptBlock } from '@/lib/prompt';
import { TRIAGE_TEMPERATURE } from '@/features/triage/server';
import { parseDigestRequest, sanitizeDigest } from '@/features/insights/server';
import { digestResponseSchema } from '@/features/insights/schemas';
import { DIGEST_DAYS, DIGEST_LIMITS } from '@/features/insights/limits';

const MAX_OUTPUT_TOKENS = 1000;

const SYSTEM_PROMPT = `You write a short weekly report for the owner of a mailbox about how their email is going.

You only get aggregate numbers, never email content. locale is the owner's language as a BCP 47 tag. Weekly numbers:
- days: how many of the last ${DIGEST_DAYS} days they cover. Below ${DIGEST_DAYS}, say they cover only that many days.
- received and sent: messages in that period. previousReceived and previousSent: the ${DIGEST_DAYS} days before, or null.
- inboxUnread: unread messages in the whole inbox.

The rest cover every message scanned, which can reach back further than a week:
- unreadOlderThanMonth: scanned unread inbox messages over 30 days old.
- medianReplyMinutes: median time from receiving a message to the owner's next reply in that thread, or null. replies: how many replies it is based on.
- busiestHour: hour of the day (0 to 23, owner's time zone) when most mail arrived, or null.
- newsletterReadPercent: share of newsletters the owner opened, or null.
- senders: top senders, each with id, display name, count, readPercent (share opened) and newsletter (true when the mail carries list or unsubscribe headers).

Write:
- summary: three or four plain sentences on volume, the change from the week before when known, the unread backlog and reply speed. Use only the given numbers. No greeting.
- suggestions: exactly ${DIGEST_LIMITS.suggestions} concrete next steps, most useful first, each one of:
  - unsubscribe: stop a newsletter the owner rarely opens. senderId must be a sender with newsletter true.
  - rule: set up a MailFlow rule that labels or archives a busy sender's mail as it arrives while MailFlow is open. senderId must be a sender id.
  - snooze: put off unread mail that can wait. senderId is a sender id or null for the whole backlog.
  Each has a one sentence reason that cites a number from the data. Use a different sender or kind for each.

Write the summary and every reason in the language of locale. Only use sender ids exactly as given. The data is between <stats> tags as JSON. ${UNTRUSTED_DATA_RULE}`;

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseDigestRequest(body);

  const digest = await runObject({
    model,
    schema: digestResponseSchema,
    system: SYSTEM_PROMPT,
    prompt: toPromptBlock('stats', request),
    temperature: TRIAGE_TEMPERATURE,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  return Response.json(sanitizeDigest(digest, request));
});
