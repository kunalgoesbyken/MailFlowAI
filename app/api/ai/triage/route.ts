import { generateObject } from 'ai';
import { z } from 'zod';
import { aiRoute } from '@/lib/ai-route';
import {
  TRIAGE_CATEGORIES,
  TRIAGE_LIMITS,
  TRIAGE_META,
  type TriageResponse,
} from '@/features/triage/categories';
import {
  TRIAGE_MODEL_OPTIONS,
  UNTRUSTED_NOTICE,
  keepKnown,
  parseEmails,
  toPromptBlock,
} from '@/features/triage/server';

const resultSchema = z.object({
  results: z.array(z.object({ id: z.string(), category: z.enum(TRIAGE_CATEGORIES) })),
});

const categoryList = TRIAGE_CATEGORIES.map((category) => `- ${category}: ${TRIAGE_META[category].description}`).join('\n');

const SYSTEM_PROMPT = `You sort emails into categories for an email client.

Categories:
${categoryList}

Return exactly one result per email, copying its id exactly as given and choosing the single best category. When unsure between needs-reply and another category, choose needs-reply only if a person is clearly waiting on the recipient.

The emails are given between <emails> tags as JSON. ${UNTRUSTED_NOTICE}`;

export const POST = aiRoute(async ({ body, model }) => {
  const emails = parseEmails(body.emails, TRIAGE_LIMITS.maxBatch);

  const { object } = await generateObject({
    model,
    schema: resultSchema,
    system: SYSTEM_PROMPT,
    prompt: toPromptBlock(
      'emails',
      emails.map(({ id, from, subject, snippet }) => ({ id, from, subject, snippet }))
    ),
    ...TRIAGE_MODEL_OPTIONS,
  });

  const response: TriageResponse = { results: keepKnown(object.results, emails) };
  return Response.json(response);
});
