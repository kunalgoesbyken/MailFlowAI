import { aiRoute } from '@/lib/ai-route';
import { keepKnown, runObject } from '@/lib/ai-model';
import { UNTRUSTED_DATA_RULE, toPromptBlock } from '@/lib/prompt';
import { TRIAGE_CATEGORIES, TRIAGE_LIMITS, TRIAGE_META } from '@/features/triage/categories';
import { triageResponseSchema, type TriageResponse } from '@/features/triage/schemas';
import { TRIAGE_MODEL_OPTIONS, parseEmails } from '@/features/triage/server';

const categoryList = TRIAGE_CATEGORIES.map((category) => `- ${category}: ${TRIAGE_META[category].description}`).join('\n');

const SYSTEM_PROMPT = `You sort emails into categories for an email client. Emails can be in any language.

Categories:
${categoryList}

Return exactly one result per email, copying its id exactly as given and choosing the single best category. When unsure between needs-reply and another category, choose needs-reply only if a person is clearly waiting on the recipient.

The emails are given between <emails> tags as JSON. ${UNTRUSTED_DATA_RULE}`;

export const POST = aiRoute(async ({ body, model }) => {
  const emails = parseEmails(body.emails, TRIAGE_LIMITS.maxBatch);

  const { results } = await runObject({
    model,
    schema: triageResponseSchema,
    system: SYSTEM_PROMPT,
    prompt: toPromptBlock(
      'emails',
      emails.map(({ id, from, subject, snippet }) => ({ id, from, subject, snippet }))
    ),
    ...TRIAGE_MODEL_OPTIONS,
  });

  const response: TriageResponse = { results: keepKnown(results, emails) };
  return Response.json(response);
});
