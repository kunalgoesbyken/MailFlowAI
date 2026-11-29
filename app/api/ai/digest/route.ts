import { aiRoute } from '@/lib/ai-route';
import { resolveRowIds, runObject, toNumberedRows } from '@/lib/ai-model';
import { UNTRUSTED_DATA_RULE, clean, toPromptBlock } from '@/lib/prompt';
import { TRIAGE_CATEGORIES, TRIAGE_LIMITS, TRIAGE_META } from '@/features/triage/categories';
import { digestModelSchema, type DigestResponse } from '@/features/triage/schemas';
import { TRIAGE_TEMPERATURE, parseEmails } from '@/features/triage/server';

const MAX_OUTPUT_TOKENS = 2000;

const categoryList = TRIAGE_CATEGORIES.map((category) => `- ${category}: ${TRIAGE_META[category].description}`).join('\n');

const SYSTEM_PROMPT = `You write a short daily digest of a mailbox for its owner.

Each email is an array [n, from, subject, snippet, category or null, new], where new is 1 when it arrived since the owner last looked. Categories:
${categoryList}

Write:
- overview: two or three plain sentences on what arrived and what is waiting on the owner. No greeting.
- needsReply: emails where someone is waiting on the owner, most urgent first. For each, action is a short phrase saying what to do.
- highlights: up to five other new emails worth knowing about, each with a one sentence summary. Skip promotions and newsletters unless they carry something important.

Use n as id, and never invent emails. Write in the language most of the emails are written in.

The emails are given between <emails> tags as JSON. ${UNTRUSTED_DATA_RULE}`;

export const POST = aiRoute(async ({ body, model }) => {
  const emails = parseEmails(body.emails, TRIAGE_LIMITS.maxDigestEmails);

  const digest = await runObject({
    model,
    schema: digestModelSchema,
    system: SYSTEM_PROMPT,
    prompt: toPromptBlock(
      'emails',
      toNumberedRows(emails, ({ from, subject, snippet, category, isNew }) => [from, subject, snippet, category, isNew ? 1 : 0])
    ),
    temperature: TRIAGE_TEMPERATURE,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  const response: DigestResponse = {
    overview: clean(digest.overview, TRIAGE_LIMITS.maxOverviewChars),
    needsReply: resolveRowIds(digest.needsReply, emails).map(({ id, action }) => ({
      id,
      action: clean(action, TRIAGE_LIMITS.maxNoteChars),
    })),
    highlights: resolveRowIds(digest.highlights, emails).map(({ id, summary }) => ({
      id,
      summary: clean(summary, TRIAGE_LIMITS.maxNoteChars),
    })),
  };
  return Response.json(response);
});
