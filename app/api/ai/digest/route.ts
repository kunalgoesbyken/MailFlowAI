import { z } from 'zod';
import { aiRoute } from '@/lib/ai-route';
import { keepKnown, runObject } from '@/lib/ai-model';
import { clean } from '@/lib/chat-guard';
import { UNTRUSTED_DATA_RULE, toPromptBlock } from '@/lib/prompt';
import {
  TRIAGE_CATEGORIES,
  TRIAGE_LIMITS,
  TRIAGE_META,
  type DigestResponse,
} from '@/features/triage/categories';
import { TRIAGE_MODEL_OPTIONS, parseEmails } from '@/features/triage/server';

const digestSchema = z.object({
  overview: z.string(),
  needsReply: z.array(z.object({ id: z.string(), action: z.string() })),
  highlights: z.array(z.object({ id: z.string(), summary: z.string() })),
});

const categoryList = TRIAGE_CATEGORIES.map((category) => `- ${category}: ${TRIAGE_META[category].description}`).join('\n');

const SYSTEM_PROMPT = `You write a short daily digest of a mailbox for its owner.

Each email has an id, sender, subject, snippet, an optional category and isNew, which is true when it arrived since the owner last looked. Categories:
${categoryList}

Write:
- overview: two or three plain sentences on what arrived and what is waiting on the owner. No greeting.
- needsReply: emails where someone is waiting on the owner, most urgent first. For each, action is a short phrase saying what to do.
- highlights: up to five other new emails worth knowing about, each with a one sentence summary. Skip promotions and newsletters unless they carry something important.

Only use ids exactly as given and never invent emails. Write in the language most of the emails are written in.

The emails are given between <emails> tags as JSON. ${UNTRUSTED_DATA_RULE}`;

export const POST = aiRoute(async ({ body, model }) => {
  const emails = parseEmails(body.emails, TRIAGE_LIMITS.maxDigestEmails);

  const digest = await runObject({
    model,
    schema: digestSchema,
    system: SYSTEM_PROMPT,
    prompt: toPromptBlock('emails', emails),
    ...TRIAGE_MODEL_OPTIONS,
  });

  const response: DigestResponse = {
    overview: clean(digest.overview, TRIAGE_LIMITS.maxOverviewChars),
    needsReply: keepKnown(digest.needsReply, emails).map(({ id, action }) => ({
      id,
      action: clean(action, TRIAGE_LIMITS.maxNoteChars),
    })),
    highlights: keepKnown(digest.highlights, emails).map(({ id, summary }) => ({
      id,
      summary: clean(summary, TRIAGE_LIMITS.maxNoteChars),
    })),
  };
  return Response.json(response);
});
