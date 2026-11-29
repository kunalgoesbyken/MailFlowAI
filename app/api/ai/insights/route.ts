import { aiRoute } from '@/lib/ai-route';
import { runObject } from '@/lib/ai-model';
import { UNTRUSTED_DATA_RULE, toPromptBlock } from '@/lib/prompt';
import { TRIAGE_MODEL_OPTIONS } from '@/features/triage/server';
import { parseDigestRequest, sanitizeDigest } from '@/features/insights/server';
import { digestResponseSchema } from '@/features/insights/schemas';
import { DIGEST_DAYS, DIGEST_LIMITS } from '@/features/insights/limits';

const SYSTEM_PROMPT = `You write a short weekly report for the owner of a mailbox about how their email is going.

You only get aggregate numbers, never email content. locale is the owner's language as a BCP 47 tag. The weekly numbers:
- days: how many of the last ${DIGEST_DAYS} days the numbers cover. When it is below ${DIGEST_DAYS}, say the numbers cover only that many days.
- received and sent: messages in that period. previousReceived and previousSent: the ${DIGEST_DAYS} days before, or null when unknown.
- inboxUnread: unread messages in the whole inbox, counted by Gmail.

The other numbers cover every message the owner scanned, which can reach back further than a week:
- unreadOlderThanMonth: how many scanned unread inbox messages are over 30 days old.
- medianReplyMinutes: the median time between receiving a message and the owner's next reply in the same thread, or null. replies is how many replies that median is based on.
- busiestHour: the hour of the day (0 to 23, in the owner's time zone) when most mail arrived, or null.
- newsletterReadPercent: share of newsletter emails the owner opened, or null.
- senders: the top senders, each with an id, a display name, how many emails they sent, readPercent (share the owner opened) and newsletter (true when the mail carries list or unsubscribe headers).

Write:
- summary: three or four plain sentences on volume, the change from the week before when known, the unread backlog and reply speed. Use only the numbers given and never invent any. No greeting.
- suggestions: exactly ${DIGEST_LIMITS.suggestions} concrete next steps, most useful first, each one of these kinds:
  - unsubscribe: stop a newsletter the owner rarely opens. senderId must be the id of a sender with newsletter true.
  - rule: set up a MailFlow rule that labels or archives a busy sender's mail as it arrives while MailFlow is open. senderId must be a sender id.
  - snooze: put off unread mail that can wait. senderId is a sender id or null for the whole backlog.
  Each has a one sentence reason that cites a number from the data. Give each suggestion a different sender or kind.

Write the summary and every reason in the language of locale. Only use sender ids exactly as given. The data is between <stats> tags as JSON. ${UNTRUSTED_DATA_RULE}`;

export const POST = aiRoute(async ({ body, model }) => {
  const request = parseDigestRequest(body);

  const digest = await runObject({
    model,
    schema: digestResponseSchema,
    system: SYSTEM_PROMPT,
    prompt: toPromptBlock('stats', request),
    ...TRIAGE_MODEL_OPTIONS,
  });

  return Response.json(sanitizeDigest(digest, request));
});
