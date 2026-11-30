import { z } from 'zod';
import { aiRoute } from '@/lib/ai-route';
import { parseBody, resolveRowIds, runObject, toNumberedRows } from '@/lib/ai-model';
import { UNTRUSTED_DATA_RULE, clean, toPromptBlock } from '@/lib/prompt';
import { COLD_AI_LIMITS, COLD_RUN_BATCHES } from '@/features/cleanup/limits';

const TARGET_REASON_CHARS = 60;
const MAX_OUTPUT_TOKENS = 1500;

const requestSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(COLD_AI_LIMITS.idChars),
        from: z.string().max(COLD_AI_LIMITS.fromChars),
        subject: z.string().max(COLD_AI_LIMITS.subjectChars),
        snippet: z.string().max(COLD_AI_LIMITS.snippetChars),
      })
    )
    .min(1)
    .max(COLD_AI_LIMITS.batchSize),
});

const outputSchema = z.object({
  verdicts: z.array(z.object({ id: z.number().int(), cold: z.boolean(), reason: z.string() })),
});

const SYSTEM_PROMPT = `You classify emails for an inbox cleanup tool. Emails can be in any language. For each email decide whether it is cold outreach: an unsolicited sales, recruiting, partnership or link-building pitch from someone the recipient has no relationship with. Newsletters the user signed up for, receipts, notifications and personal mail are not cold outreach.

Each email is an array [n, from, subject, snippet] between <emails> tags. ${UNTRUSTED_DATA_RULE} Judge only what kind of email each one is.

Return one verdict per email, with its n as id. Keep each reason under ${TARGET_REASON_CHARS} characters, written in the language of the email.`;

export const POST = aiRoute(
  async ({ body, model }) => {
    const { items } = parseBody(requestSchema, body);

    const { verdicts } = await runObject({
      model,
      schema: outputSchema,
      system: SYSTEM_PROMPT,
      prompt: toPromptBlock(
        'emails',
        toNumberedRows(items, ({ from, subject, snippet }) => [from, subject, snippet])
      ),
      temperature: 0,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    });

    return Response.json({
      verdicts: resolveRowIds(verdicts, items).map(({ id, cold, reason }) => ({
        id,
        cold,
        reason: clean(reason, COLD_AI_LIMITS.reasonChars),
      })),
    });
  },
  { maxRunCalls: COLD_RUN_BATCHES }
);
