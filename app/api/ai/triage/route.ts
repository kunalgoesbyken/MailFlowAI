import { aiRoute } from '@/lib/ai-route';
import { resolveRowIds, runObject, toNumberedRows } from '@/lib/ai-model';
import { UNTRUSTED_DATA_RULE, toPromptBlock } from '@/lib/prompt';
import { TRIAGE_CATEGORIES, TRIAGE_LIMITS, TRIAGE_META, TRIAGE_RUN_BATCHES } from '@/features/triage/categories';
import { triageModelSchema, type TriageResponse } from '@/features/triage/schemas';
import { TRIAGE_TEMPERATURE, parseEmails } from '@/features/triage/server';

const MAX_OUTPUT_TOKENS = 1500;

const categoryList = TRIAGE_CATEGORIES.map((category) => `- ${category}: ${TRIAGE_META[category].description}`).join('\n');

const SYSTEM_PROMPT = `You sort emails into categories for an email client. Emails can be in any language.

Categories:
${categoryList}

Each email is an array [n, from, subject, snippet] between <emails> tags. Return one result per email: its n as id and the single best category. Choose needs-reply over another category only when a person is clearly waiting on the recipient.

${UNTRUSTED_DATA_RULE}`;

export const POST = aiRoute(
  async ({ body, model }) => {
    const emails = parseEmails(body.emails, TRIAGE_LIMITS.maxBatch);

    const { results } = await runObject({
      model,
      schema: triageModelSchema,
      system: SYSTEM_PROMPT,
      prompt: toPromptBlock(
        'emails',
        toNumberedRows(emails, ({ from, subject, snippet }) => [from, subject, snippet])
      ),
      temperature: TRIAGE_TEMPERATURE,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    });

    const response: TriageResponse = { results: resolveRowIds(results, emails) };
    return Response.json(response);
  },
  { maxRunCalls: TRIAGE_RUN_BATCHES }
);
